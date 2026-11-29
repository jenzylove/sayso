import {
  ComputeBudgetProgram, Connection, Keypair, PublicKey, Transaction, SendTransactionError,
} from "@solana/web3.js";
import { PAY_COMPUTE_UNITS } from "./constants";
import { FamilyKeys, payIx } from "./ix";
import { intentPda } from "./pdas";

export type PayErrorCode =
  | "InvalidDestination"
  | "SpendingLimitExceeded"
  | "AboveMaxPerCall"
  | "Paused"
  | "NotGuardServer"
  | "AlreadyPaid"
  | "ZeroAmount"
  | "Unknown";

export type PayError = { code: PayErrorCode; message: string; logs: string[] };

/** Maps program logs or an error message to a known refusal. */
export function classifyError(text: string): PayErrorCode {
  if (/InvalidDestination/.test(text)) return "InvalidDestination";
  // Squads over its limit, or Sayso's own daily total (survives the son approving a new agent)
  if (/SpendingLimitExceeded|AboveDailyTotal/.test(text)) return "SpendingLimitExceeded";
  if (/AboveMaxPerCall/.test(text)) return "AboveMaxPerCall";
  if (/NotGuardServer/.test(text)) return "NotGuardServer";
  if (/\bPaused\b/.test(text)) return "Paused";
  if (/ZeroAmount/.test(text)) return "ZeroAmount";
  if (/already in use/.test(text)) return "AlreadyPaid";
  return "Unknown";
}

export type PayParams = {
  conn: Connection;
  server: Keypair;
  family: FamilyKeys;
  callId: Buffer;
  amount: bigint;
  naira_cash: bigint;
  naira_fee: bigint;
  destination: PublicKey;
};

export type PayResult =
  | { ok: true; sig: string; intent: PublicKey }
  | { ok: false; sig?: string; intent: PublicKey; error: PayError };

function buildTx(p: PayParams): Transaction {
  return new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: PAY_COMPUTE_UNITS }),
    ...payIx({
      server: p.server.publicKey, family: p.family, callId: p.callId, amount: p.amount,
      nairaCash: p.naira_cash, nairaFee: p.naira_fee, destination: p.destination,
    }),
  );
}

async function logsOf(e: unknown, conn: Connection): Promise<string[]> {
  if (e instanceof SendTransactionError) {
    try {
      const l = await e.getLogs(conn);
      if (l?.length) return l;
    } catch { /* fall through */ }
    if (e.logs?.length) return e.logs;
  }
  const l = (e as { logs?: string[] } | null)?.logs;
  return Array.isArray(l) ? l : [];
}

/** Normal path: simulate first, so a refused payment never costs a fee and never lands on chain. */
export async function pay(p: PayParams): Promise<PayResult> {
  const intent = intentPda(p.family.multisig, p.callId);
  const tx = buildTx(p);
  try {
    const { blockhash, lastValidBlockHeight } = await p.conn.getLatestBlockhash("confirmed");
    tx.recentBlockhash = blockhash;
    tx.feePayer = p.server.publicKey;
    tx.sign(p.server);
    const sig = await p.conn.sendRawTransaction(tx.serialize(), { preflightCommitment: "confirmed" });
    const res = await waitForStatus(p.conn, sig, lastValidBlockHeight);
    if (res.value.err) {
      const logs = await fetchLogs(p.conn, sig);
      return { ok: false, sig, intent, error: { code: classifyError(logs.join("\n") + JSON.stringify(res.value.err)), message: JSON.stringify(res.value.err), logs } };
    }
    return { ok: true, sig, intent };
  } catch (e) {
    const logs = await logsOf(e, p.conn);
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, intent, error: { code: classifyError(logs.join("\n") + "\n" + message), message, logs } };
  }
}

/** Polls the signature instead of using websockets, so a failed transaction comes back as a value, not a throw. */
async function waitForStatus(conn: Connection, sig: string, lastValidBlockHeight: number): Promise<{ value: { err: unknown } }> {
  for (;;) {
    const st = await conn.getSignatureStatuses([sig], { searchTransactionHistory: false });
    const v = st.value[0];
    if (v && (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized" || v.err)) return { value: { err: v.err } };
    if ((await conn.getBlockHeight("confirmed")) > lastValidBlockHeight) throw new Error("Transaction expired before it was confirmed");
    await new Promise((r) => setTimeout(r, 500));
  }
}

async function fetchLogs(conn: Connection, sig: string): Promise<string[]> {
  for (let i = 0; i < 10; i++) {
    const t = await conn.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    if (t?.meta?.logMessages) return t.meta.logMessages;
    await new Promise((r) => setTimeout(r, 600));
  }
  return [];
}

/**
 * For the "hack the server" demo: skips the preflight simulation so a refused attempt is
 * sent to the network and lands on chain as a failed transaction with a signature.
 * The error name is read from the confirmed transaction's own logs.
 */
export async function payUnchecked(p: PayParams): Promise<PayResult> {
  const intent = intentPda(p.family.multisig, p.callId);
  const tx = buildTx(p);
  const { blockhash, lastValidBlockHeight } = await p.conn.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = p.server.publicKey;
  tx.sign(p.server);
  let sig: string;
  try {
    sig = await p.conn.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { ok: false, intent, error: { code: "Unknown", message: `Could not send: ${message}`, logs: [] } };
  }
  const res = await waitForStatus(p.conn, sig, lastValidBlockHeight);
  if (!res.value.err) return { ok: true, sig, intent };
  const logs = await fetchLogs(p.conn, sig);
  return { ok: false, sig, intent, error: { code: classifyError(logs.join("\n")), message: JSON.stringify(res.value.err), logs } };
}
