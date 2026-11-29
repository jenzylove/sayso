import "server-only";
import { PublicKey } from "@solana/web3.js";
import { requestAgent, getAgentByCode, createPendingPayout, confirmPayout, failPayout, endCall, logEvent, recordPinFailure, resetPinFailures } from "@/lib/db/repo";
import { quote as makeQuote } from "@/lib/core/quote";
import { verifyPin } from "@/lib/core/pin";
import { callIdBytes } from "@/lib/core/callId";
import { formatNaira, spokenNaira } from "@/lib/core/format";
import { pay } from "@/lib/solana/pay";
import { vaultBalance } from "@/lib/solana/read";
import { explorerTx, getNetwork } from "@/lib/solana/constants";
import { conn, serverKey } from "./env";
import { offrampRate } from "./paj";
import { getCall, setCallQuote, setPinOk, getFamilyChain, approvalStatus, type CallQuote } from "./store";

export class ToolError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

async function loadCall(callId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(callId ?? ""))) throw new ToolError("unknown_call", "This call is not known to Sayso.");
  const call = await getCall(callId);
  if (!call) throw new ToolError("unknown_call", "This call is not known to Sayso.");
  const family = await getFamilyChain(call.family_id);
  if (!family) throw new ToolError("unknown_family", "This call has no family.");
  return { call, family };
}

const cleanCode = (c: string) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

export async function lookupAgent(callId: string, agentCode: string) {
  const { family } = await loadCall(callId);
  const agent = await getAgentByCode(cleanCode(agentCode), family.network);
  if (!agent || !agent.active) {
    return { found: false, spoken: `I could not find an agent with the code ${cleanCode(agentCode).split("").join(" ")}. Please ask the agent for his Sayso code again.` };
  }
  const status = await approvalStatus(family.id, agent.id);
  if (status === "none") await requestAgent(family.id, agent.id);
  const fee = BigInt(agent.fee_naira);
  return {
    found: true,
    approved: status === "approved",
    account_name: agent.account_name,
    bank_name: agent.bank_name,
    fee_naira: fee.toString(),
    spoken: status === "approved"
      ? `This agent is ${agent.account_name} at ${agent.bank_name}. Your son approved this agent. The agent fee is ${spokenNaira(fee)}.`
      : `This agent is ${agent.account_name} at ${agent.bank_name}. Your son has not approved this agent yet. I have sent this agent to your son to approve. Once he says yes, I can pay.`,
  };
}

export async function quoteTool(callId: string, agentCode: string, cashNaira: number | string) {
  const { call, family } = await loadCall(callId);
  if (family.locked) throw new ToolError("locked", "Payments are locked after three wrong PINs. Her son must unlock them.");
  const agent = await getAgentByCode(cleanCode(agentCode), family.network);
  if (!agent || !agent.active) throw new ToolError("unknown_agent", "No active agent with that code. New agents must finish their bank check first.");
  const st = await approvalStatus(family.id, agent.id);
  if (st !== "approved") {
    if (st === "none") await requestAgent(family.id, agent.id);
    await logEvent(family.id, "agent_pending", { agent_code: agent.code, call_id: call.id });
    return { quoted: false, spoken: `Your son has not approved ${agent.account_name} yet, so I cannot pay this agent. I have sent this agent to your son to approve. Once he says yes, ask me again.` };
  }
  const cash = BigInt(String(cashNaira).replace(/[^0-9]/g, "") || "0");
  if (cash <= 0n) throw new ToolError("bad_amount", "The cash amount must be above zero.");
  const fee = BigInt(agent.fee_naira);
  const rate = await offrampRate();
  const q = makeQuote({ cashNaira: cash, feeNaira: fee, nairaPerUsdc: rate });
  if (q.usdcBaseUnits > BigInt(family.max_per_call)) {
    return { quoted: false, spoken: `${spokenNaira(q.totalNaira)} is more than your son allows in one payment. Please ask for less.` };
  }
  const saved: CallQuote = {
    agent_id: agent.id, agent_code: agent.code, cash_naira: cash.toString(), fee_naira: fee.toString(),
    total_naira: q.totalNaira.toString(), usdc: q.usdcBaseUnits.toString(), rate, quoted_at: new Date().toISOString(),
  };
  await setCallQuote(call.id, saved);
  return {
    quoted: true,
    cash_naira: saved.cash_naira, fee_naira: saved.fee_naira, total_naira: saved.total_naira, usdc: saved.usdc, rate,
    spoken: `${spokenNaira(cash)} cash, plus ${spokenNaira(fee)} agent fee. That is ${spokenNaira(q.totalNaira)} to ${agent.account_name}, ${agent.bank_name}. If this is right, type your PIN on the keypad.`,
  };
}

/** Keypad PIN for a call. The PIN never passes through the voice model. */
export async function submitPin(callId: string, pin: string) {
  const { call, family } = await loadCall(callId);
  if (family.locked) return { accepted: false, locked: true, failures: 3, message: "Payments are locked. Her son must unlock them." };
  if (!call.quote) return { accepted: false, locked: false, failures: 0, message: "There is no amount to confirm yet." };
  if (!family.pin_hash || !family.pin_salt) return { accepted: false, locked: false, failures: 0, message: "No PIN is set for this family." };
  if (verifyPin(pin, family.pin_hash, family.pin_salt)) {
    await setPinOk(call.id);
    await resetPinFailures(family.id);
    return { accepted: true, locked: false, failures: 0, message: "PIN accepted." };
  }
  const r = await recordPinFailure(family.id);
  await logEvent(family.id, "pin_wrong", { call_id: call.id, failures: r.failures });
  return { accepted: false, locked: r.locked, failures: r.failures, message: r.locked ? "Three wrong PINs. Payments are locked and her son has been told." : "That PIN is not right." };
}

export async function payTool(callId: string) {
  const { call, family } = await loadCall(callId);
  const q = call.quote;
  if (!q) return { paid: false, reason: "no_quote", spoken: "Tell me how much cash you want and the agent code first." };
  if (family.locked) return { paid: false, reason: "locked", spoken: "Payments are locked after three wrong PINs. Your son must unlock them." };
  if (!call.pin_ok) return { paid: false, reason: "no_pin", spoken: "Please type your PIN on the keypad first." };
  if (!family.spending_limit) throw new ToolError("no_limit", "This family has no spending limit on chain.");

  const agentRow = await getAgentByCode(q.agent_code, family.network);
  if (!agentRow) throw new ToolError("unknown_agent", "Agent disappeared.");

  const created = await createPendingPayout({
    callId: call.id, familyId: family.id, agentId: q.agent_id,
    nairaCash: BigInt(q.cash_naira), nairaFee: BigInt(q.fee_naira), usdcAmount: BigInt(q.usdc), rate: q.rate,
  });
  if (created.alreadyPaid) {
    return { paid: false, reason: "already_paid", tx_sig: created.payout.tx_sig, spoken: `This call already paid ${spokenNaira(BigInt(q.total_naira))}. I will not pay again.` };
  }

  const r = await pay({
    conn: conn(), server: serverKey(),
    family: { multisig: new PublicKey(family.multisig), vault: new PublicKey(family.vault), spendingLimit: new PublicKey(family.spending_limit), mint: new PublicKey(family.mint) },
    callId: callIdBytes(call.id), amount: BigInt(q.usdc), naira_cash: BigInt(q.cash_naira), naira_fee: BigInt(q.fee_naira),
    destination: new PublicKey(agentRow.payout_address),
  });
  if (!r.ok) {
    await failPayout(call.id, `${r.error.code}: ${r.error.message}`.slice(0, 500));
    await endCall(call.id, "refused").catch(() => undefined);
    const why: Record<string, string> = {
      SpendingLimitExceeded: "This is more than your son allows today.",
      InvalidDestination: "Your son has not approved this agent.",
      AboveMaxPerCall: "This is more than your son allows in one payment.",
      Paused: "Your son has paused payments.",
      AlreadyPaid: "This call already paid. I will not pay again.",
    };
    return { paid: false, reason: r.error.code, spoken: `Solana refused the payment. ${why[r.error.code] ?? "Nothing was sent."}` };
  }
  await confirmPayout(call.id, r.sig, r.intent.toBase58());
  await endCall(call.id, "paid").catch(() => undefined);
  return {
    paid: true, tx_sig: r.sig, explorer: explorerTx(r.sig, getNetwork()),
    spoken: `Paid. ${agentRow.account_name} has received ${spokenNaira(BigInt(q.total_naira))}. Count exactly ${spokenNaira(BigInt(q.cash_naira))} in cash before you leave.`,
  };
}

export async function balanceTool(callId: string) {
  const { family } = await loadCall(callId);
  const usdc = await vaultBalance(conn(), new PublicKey(family.vault), new PublicKey(family.mint));
  const rate = await offrampRate();
  const naira = BigInt(Math.floor((Number(usdc) / 1e6) * rate));
  return {
    usdc: usdc.toString(), naira_estimate: naira.toString(),
    spoken: `You have about ${spokenNaira(naira)}. That is ${formatNaira(naira)} at today's rate.`,
  };
}
