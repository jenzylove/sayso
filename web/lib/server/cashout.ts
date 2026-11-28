import "server-only";
import { ComputeBudgetProgram, PublicKey, Transaction } from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction, getAssociatedTokenAddressSync, decodeTransferCheckedInstruction,
} from "@solana/spl-token";
import { getAgentByCode, logEvent } from "@/lib/db/repo";
import { db } from "@/lib/db/client";
import { MAINNET_USDC, USDC_DECIMALS, getNetwork, explorerTx } from "@/lib/solana/constants";
import { conn, serverKey } from "./env";
import { ToolError } from "./tools";
import { createOfframpOrder, getOrder } from "./paj";

async function agentWithBank(code: string) {
  if (getNetwork() !== "mainnet") throw new ToolError("devnet", "Test network: no naira moves. Cash out works on mainnet only.");
  const a = await getAgentByCode(code.toUpperCase(), "mainnet");
  if (!a) throw new ToolError("unknown_agent", "No agent with that code.");
  const { data } = await db().from("agents").select("bank_id, account_number").eq("id", a.id).single();
  const bank = data as { bank_id: string | null; account_number: string | null } | null;
  if (!bank?.bank_id || !bank.account_number) throw new ToolError("no_bank", "This agent has no bank account on file.");
  return { agent: a, bankId: bank.bank_id, accountNumber: bank.account_number };
}

function buildTransfer(agent: PublicKey, deposit: PublicKey, amount: bigint, blockhash: string) {
  const server = serverKey().publicKey;
  const from = getAssociatedTokenAddressSync(MAINNET_USDC, agent);
  const to = getAssociatedTokenAddressSync(MAINNET_USDC, deposit, true);
  const tx = new Transaction({ feePayer: server, recentBlockhash: blockhash }).add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 60_000 }),
    createAssociatedTokenAccountIdempotentInstruction(server, to, deposit, MAINNET_USDC),
    createTransferCheckedInstruction(from, MAINNET_USDC, to, agent, amount, USDC_DECIMALS),
  );
  return tx;
}

/**
 * Cash out everything in the agent's wallet: a PAJ order for his whole USDC balance (rounded down to
 * cents), paid as naira to his own bank, and the transfer for him to sign. Sending the whole balance
 * means a small rate move between mum's quote and the cash out can never make it fail.
 */
export async function prepareCashout(code: string) {
  const { agent, bankId, accountNumber } = await agentWithBank(code);
  const owner = new PublicKey(agent.payout_address);
  const bal = await conn().getTokenAccountBalance(getAssociatedTokenAddressSync(MAINNET_USDC, owner)).catch(() => null);
  const units = BigInt(bal?.value.amount ?? "0");
  const cents = Number(units / 10_000n) / 100; // floor to 0.01 USDC
  if (cents < 0.5) throw new ToolError("nothing_to_cash_out", "Nothing to cash out yet.");
  const base = process.env.SAYSO_PUBLIC_URL ?? "";
  const order = await createOfframpOrder({ bankId, accountNumber, amount: cents, mint: MAINNET_USDC.toBase58(), webhookURL: `${base}/api/paj/webhook` });
  const amount = BigInt(Math.round(order.amount * 1e6));
  if (amount > units) throw new ToolError("order_too_big", "PAJ asked for more than the wallet holds.");
  const { blockhash } = await conn().getLatestBlockhash("confirmed");
  const tx = buildTransfer(owner, new PublicKey(order.address), amount, blockhash);
  return {
    orderId: order.id, depositAddress: order.address, usdc: amount.toString(), naira: String(order.fiatAmount), rate: order.rate,
    tx: tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64"),
  };
}

/** The agent signed; check it is exactly the transfer for that PAJ order, then pay the fee and send. */
export async function submitCashout(code: string, orderId: string, signedTxB64: string) {
  const { agent } = await agentWithBank(code);
  const agentKey = new PublicKey(agent.payout_address);
  const tx = Transaction.from(Buffer.from(signedTxB64, "base64"));
  const order = (await getOrder(orderId)) as unknown as { address?: string; amount?: number; status?: string };
  if (!order?.address || order.amount === undefined) throw new ToolError("bad_order", "PAJ does not know this order.");

  const expected = buildTransfer(agentKey, new PublicKey(order.address), BigInt(Math.round(order.amount * 1e6)), tx.recentBlockhash!);
  const same = tx.instructions.length === expected.instructions.length && tx.instructions.every((ix, i) => {
    const e = expected.instructions[i];
    return ix.programId.equals(e.programId) && ix.data.equals(e.data) && ix.keys.length === e.keys.length &&
      ix.keys.every((k, j) => k.pubkey.equals(e.keys[j].pubkey) && k.isSigner === e.keys[j].isSigner && k.isWritable === e.keys[j].isWritable);
  });
  if (!same || !tx.feePayer?.equals(serverKey().publicKey)) throw new ToolError("tx_mismatch", "This is not the cash out transaction Sayso prepared.");
  decodeTransferCheckedInstruction(tx.instructions[2], TOKEN_PROGRAM_ID); // throws if malformed
  if (!tx.signatures.find((s) => s.publicKey.equals(agentKey))?.signature) throw new ToolError("unsigned", "The agent has not signed.");

  tx.partialSign(serverKey());
  const sig = await conn().sendRawTransaction(tx.serialize(), { skipPreflight: false });
  await conn().confirmTransaction(sig, "confirmed");
  await logEvent(null, "cashout", { agent_code: agent.code, order_id: orderId, tx_sig: sig, usdc: String(Math.round(order.amount * 1e6)), naira: (order as { fiatAmount?: number }).fiatAmount ?? null, status: "sent" });
  return { txSig: sig, explorerUrl: explorerTx(sig, "mainnet"), orderId };
}
