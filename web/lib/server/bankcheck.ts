import "server-only";
import { createHash, randomInt } from "crypto";
import { ComputeBudgetProgram, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, createTransferCheckedInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { db } from "@/lib/db/client";
import { MAINNET_USDC, USDC_DECIMALS, explorerTx } from "@/lib/solana/constants";
import { conn, serverKey } from "./env";
import { createOfframpOrder } from "./paj";
import { ToolError } from "./tools";

const MAX_ATTEMPTS = 3;
const hash = (code: string, naira: number) => createHash("sha256").update(`sayso-bank-check:${code}:${naira}`).digest("hex");

/**
 * Penny check. Sayso sends a random ₦101 to ₦199 to the agent's bank account through PAJ, paid from
 * the server's own USDC. He must type the exact amount back, which proves he receives that account's
 * alerts. Until then his code cannot be quoted, paid or approved.
 */
export async function startBankCheck(code: string, bankId: string, accountNumber: string) {
  const naira = randomInt(101, 200);
  const order = await createOfframpOrder({
    bankId, accountNumber, fiatAmount: naira, mint: MAINNET_USDC.toBase58(),
    webhookURL: `${process.env.SAYSO_PUBLIC_URL ?? ""}/api/paj/webhook`,
  });
  const server = serverKey();
  const amount = BigInt(Math.round(order.amount * 1e6));
  const from = getAssociatedTokenAddressSync(MAINNET_USDC, server.publicKey);
  const bal = await conn().getTokenAccountBalance(from).catch(() => null);
  if (!bal || BigInt(bal.value.amount) < amount) throw new ToolError("check_unfunded", "Sayso cannot send the bank check right now. Please try again later.");
  const deposit = new PublicKey(order.address);
  const to = getAssociatedTokenAddressSync(MAINNET_USDC, deposit, true);
  const tx = new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 60_000 }),
    createAssociatedTokenAccountIdempotentInstruction(server.publicKey, to, deposit, MAINNET_USDC),
    createTransferCheckedInstruction(from, MAINNET_USDC, to, server.publicKey, amount, USDC_DECIMALS),
  );
  const sig = await sendAndConfirmTransaction(conn(), tx, [server], { commitment: "confirmed" });
  const { error } = await db().from("agents").update({ verify_hash: hash(code, naira), verify_attempts: 0, verify_order: order.id, active: false }).eq("code", code);
  if (error) throw new Error(`saving bank check: ${error.message}`);
  return { sent: true, txSig: sig, explorerUrl: explorerTx(sig, "mainnet") };
}

export async function verifyBankCheck(code: string, typed: number) {
  const { data, error } = await db().from("agents").select("id, verify_hash, verify_attempts, verified_at").eq("code", code.toUpperCase()).maybeSingle();
  if (error || !data) throw new ToolError("unknown_agent", "No agent with that code.");
  if (data.verified_at) return { verified: true };
  if (!data.verify_hash) throw new ToolError("no_check", "No bank check is waiting for this code.");
  if (data.verify_attempts >= MAX_ATTEMPTS) throw new ToolError("check_locked", "Too many wrong amounts. Register again to get a new check.");
  const naira = Math.round(Number(typed));
  if (hash(code.toUpperCase(), naira) !== data.verify_hash) {
    await db().from("agents").update({ verify_attempts: data.verify_attempts + 1 }).eq("id", data.id);
    const left = MAX_ATTEMPTS - data.verify_attempts - 1;
    throw new ToolError("wrong_amount", left > 0 ? `That is not the amount we sent. ${left} ${left === 1 ? "try" : "tries"} left.` : "That is not the amount we sent. This check is now locked.");
  }
  await db().from("agents").update({ verified_at: new Date().toISOString(), active: true, verify_hash: null }).eq("id", data.id);
  return { verified: true };
}
