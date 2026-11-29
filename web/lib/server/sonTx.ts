import "server-only";
import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import * as multisig from "@sqds/multisig";
import BN from "bn.js";
import { updateGuardIx } from "@/lib/solana/ix";
import { memberPda } from "@/lib/solana/pdas";
import { getAgentByCode, logEvent, markAgentApproved, requestAgent } from "@/lib/db/repo";
import { db } from "@/lib/db/client";
import { explorerTx, getNetwork } from "@/lib/solana/constants";
import { conn } from "./env";
import { ToolError } from "./tools";
import { approvedAgentAddresses, getFamilyChain, setFamilySpendingLimit } from "./store";

/**
 * Transactions the son signs with his own wallet (mainnet families). The server only builds them and,
 * after he signs, checks they are exactly what it built before sending. His key never reaches us.
 */

type Built = { tx: Transaction; spendingLimit?: PublicKey };

async function family(familyId: string) {
  const f = await getFamilyChain(familyId);
  if (!f) throw new ToolError("unknown_family", "No such family.");
  const { data } = await db().from("families").select("son_wallet").eq("id", familyId).single();
  const son = new PublicKey((data as { son_wallet: string }).son_wallet);
  return { f, son, ms: new PublicKey(f.multisig) };
}

async function nextIndex(ms: PublicKey): Promise<bigint> {
  const acc = await multisig.accounts.Multisig.fromAccountAddress(conn(), ms, "confirmed");
  return BigInt(acc.transactionIndex.toString()) + 1n;
}

function approveIxs(p: { ms: PublicKey; son: PublicKey; idx: bigint; createKey: PublicKey; mint: PublicKey; cap: bigint; agents: PublicKey[]; old: PublicKey }) {
  const spendingLimit = multisig.getSpendingLimitPda({ multisigPda: p.ms, createKey: p.createKey })[0];
  const actions: multisig.types.ConfigAction[] = [
    { __kind: "AddSpendingLimit", createKey: p.createKey, vaultIndex: 0, mint: p.mint, amount: new BN(p.cap.toString()), period: multisig.types.Period.Day, members: [memberPda(p.ms)], destinations: p.agents },
    { __kind: "RemoveSpendingLimit", spendingLimit: p.old },
  ];
  const ixs: TransactionInstruction[] = [
    multisig.instructions.configTransactionCreate({ multisigPda: p.ms, transactionIndex: p.idx, creator: p.son, actions }),
    multisig.instructions.proposalCreate({ multisigPda: p.ms, transactionIndex: p.idx, creator: p.son }),
    multisig.instructions.proposalApprove({ multisigPda: p.ms, transactionIndex: p.idx, member: p.son }),
    multisig.instructions.configTransactionExecute({ multisigPda: p.ms, transactionIndex: p.idx, member: p.son, rentPayer: p.son, spendingLimits: [spendingLimit, p.old] }),
  ];
  return { ixs, spendingLimit };
}

function sameInstructions(a: TransactionInstruction[], b: TransactionInstruction[]) {
  return a.length === b.length && a.every((ix, i) => {
    const e = b[i];
    return ix.programId.equals(e.programId) && ix.data.equals(e.data) && ix.keys.length === e.keys.length &&
      // Signer and writable flags are merged across instructions when a transaction is serialized,
      // so compare what decides the effect: program, data, and every account in order.
      ix.keys.every((k, j) => k.pubkey.equals(e.keys[j].pubkey));
  });
}

async function plan(familyId: string, action: { kind: "approve"; agentCode: string; createKey: PublicKey } | { kind: "pause"; paused: boolean }, blockhash: string): Promise<Built & { meta: Record<string, string> }> {
  const { f, son, ms } = await family(familyId);
  if (f.demo_son_secret) throw new ToolError("demo_family", "Demo families are signed by the demo son; use the demo page.");
  const tx = new Transaction({ feePayer: son, recentBlockhash: blockhash });
  if (action.kind === "pause") {
    tx.add(updateGuardIx({ owner: son, multisig: ms, paused: action.paused }));
    return { tx, meta: { paused: String(action.paused) } };
  }
  const agent = await getAgentByCode(action.agentCode.toUpperCase(), f.network);
  if (!agent || !agent.active) throw new ToolError("unknown_agent", "No active agent with that code. New agents must finish their bank check first.");
  if (!f.spending_limit) throw new ToolError("no_limit", "No spending limit on chain.");
  const current = await approvedAgentAddresses(f.id);
  if (current.includes(agent.payout_address)) throw new ToolError("already_approved", "This agent is already approved.");
  const { ixs, spendingLimit } = approveIxs({
    ms, son, idx: await nextIndex(ms), createKey: action.createKey, mint: new PublicKey(f.mint), cap: BigInt(f.daily_cap),
    agents: [...current, agent.payout_address].map((a) => new PublicKey(a)), old: new PublicKey(f.spending_limit),
  });
  tx.add(...ixs);
  return { tx, spendingLimit, meta: { agentCode: agent.code, agentId: agent.id, spendingLimit: spendingLimit.toBase58() } };
}

/** Builds the unsigned transaction for the son's wallet. */
export async function prepareSonTx(familyId: string, body: { kind: "approve"; agentCode: string } | { kind: "pause"; paused: boolean }) {
  const { blockhash } = await conn().getLatestBlockhash("confirmed");
  const createKey = PublicKey.unique();
  const action = body.kind === "approve" ? { kind: "approve" as const, agentCode: String(body.agentCode ?? ""), createKey } : { kind: "pause" as const, paused: !!body.paused };
  const built = await plan(familyId, action, blockhash);
  const { son } = await family(familyId);
  return {
    sonWallet: son.toBase58(),
    createKey: createKey.toBase58(),
    tx: built.tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"),
  };
}

/** Checks the signed transaction is exactly what we would build, sends it, then records the result. */
export async function submitSonTx(familyId: string, body: { kind: "approve"; agentCode: string; createKey: string; tx: string } | { kind: "pause"; paused: boolean; tx: string }) {
  const signed = Transaction.from(Buffer.from(String(body.tx ?? ""), "base64"));
  const action = body.kind === "approve"
    ? { kind: "approve" as const, agentCode: String(body.agentCode ?? ""), createKey: new PublicKey(String(body.createKey)) }
    : { kind: "pause" as const, paused: !!body.paused };
  const expected = await plan(familyId, action, signed.recentBlockhash!);
  const { son } = await family(familyId);
  if (!signed.feePayer?.equals(son) || !sameInstructions(signed.instructions, expected.tx.instructions)) {
    throw new ToolError("tx_mismatch", "This is not the transaction Sayso prepared. Please try again.");
  }
  if (!signed.verifySignatures()) throw new ToolError("unsigned", "The son's wallet did not sign.");
  const sig = await conn().sendRawTransaction(signed.serialize(), { skipPreflight: false });
  const { blockhash, lastValidBlockHeight } = await conn().getLatestBlockhash("confirmed");
  const r = await conn().confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  if (r.value.err) throw new ToolError("refused", "Solana refused the transaction.");
  if (action.kind === "approve") {
    await setFamilySpendingLimit(familyId, expected.meta.spendingLimit);
    await requestAgent(familyId, expected.meta.agentId);
    await markAgentApproved(familyId, expected.meta.agentId, sig);
    await logEvent(familyId, "agent_approved", { agent_code: expected.meta.agentCode, tx: sig, signed_by: "son_wallet" });
  } else {
    await logEvent(familyId, action.paused ? "paused" : "unpaused", { tx: sig, signed_by: "son_wallet" });
  }
  return { txSig: sig, explorerUrl: explorerTx(sig, getNetwork()) };
}
