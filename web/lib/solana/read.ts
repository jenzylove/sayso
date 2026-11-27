import { Connection, PublicKey } from "@solana/web3.js";
import { AccountLayout, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { SAYSO_PROGRAM_ID } from "./constants";
import { guardPda, intentPda } from "./pdas";
import { callIdFromBytes } from "../core/callId";

export type Guard = {
  address: PublicKey; multisig: PublicKey; owner: PublicKey; server: PublicKey;
  maxPerCall: bigint; paused: boolean; payouts: bigint;
};

export type Intent = {
  address: PublicKey; guard: PublicKey; callId: string; destination: PublicKey; mint: PublicKey;
  amount: bigint; nairaCash: bigint; nairaFee: bigint; slot: bigint; unixTime: bigint;
};

const INTENT_SIZE = 8 + 32 + 16 + 32 + 32 + 8 * 4 + 8 + 1;

export function decodeGuard(address: PublicKey, d: Buffer): Guard {
  return {
    address,
    multisig: new PublicKey(d.subarray(8, 40)),
    owner: new PublicKey(d.subarray(40, 72)),
    server: new PublicKey(d.subarray(72, 104)),
    maxPerCall: d.readBigUInt64LE(104),
    paused: d[112] !== 0,
    payouts: d.readBigUInt64LE(113),
  };
}

export function decodeIntent(address: PublicKey, d: Buffer): Intent {
  return {
    address,
    guard: new PublicKey(d.subarray(8, 40)),
    callId: callIdFromBytes(d.subarray(40, 56)),
    destination: new PublicKey(d.subarray(56, 88)),
    mint: new PublicKey(d.subarray(88, 120)),
    amount: d.readBigUInt64LE(120),
    nairaCash: d.readBigUInt64LE(128),
    nairaFee: d.readBigUInt64LE(136),
    slot: d.readBigUInt64LE(144),
    unixTime: d.readBigInt64LE(152),
  };
}

export async function readGuard(conn: Connection, multisig: PublicKey): Promise<Guard | null> {
  const address = guardPda(multisig);
  const acc = await conn.getAccountInfo(address, "confirmed");
  return acc ? decodeGuard(address, acc.data) : null;
}

export async function readIntent(conn: Connection, multisig: PublicKey, callId: Buffer): Promise<Intent | null> {
  const address = intentPda(multisig, callId);
  const acc = await conn.getAccountInfo(address, "confirmed");
  return acc ? decodeIntent(address, acc.data) : null;
}

export async function vaultBalance(conn: Connection, vault: PublicKey, mint: PublicKey): Promise<bigint> {
  const ata = getAssociatedTokenAddressSync(mint, vault, true);
  const acc = await conn.getAccountInfo(ata, "confirmed");
  return acc ? AccountLayout.decode(acc.data).amount : 0n;
}

/** Newest first. Reads the intent accounts, one per paid call, that belong to this smart account's guard. */
export async function recentPayouts(conn: Connection, multisig: PublicKey, limit: number): Promise<Intent[]> {
  const accounts = await conn.getProgramAccounts(SAYSO_PROGRAM_ID, {
    commitment: "confirmed",
    filters: [
      { dataSize: INTENT_SIZE },
      { memcmp: { offset: 8, bytes: guardPda(multisig).toBase58() } },
    ],
  });
  return accounts
    .map((a) => decodeIntent(a.pubkey, a.account.data))
    .sort((a, b) => (a.slot === b.slot ? 0 : a.slot < b.slot ? 1 : -1))
    .slice(0, limit);
}

/** Find a payment by its intent address (the reference the agent screen shows). Includes the creating transaction. */
export async function findPaymentByIntent(conn: Connection, intent: PublicKey): Promise<(Intent & { sig: string | null }) | null> {
  const acc = await conn.getAccountInfo(intent, "confirmed");
  if (!acc || !acc.owner.equals(SAYSO_PROGRAM_ID) || acc.data.length !== INTENT_SIZE) return null;
  const sigs = await conn.getSignaturesForAddress(intent, { limit: 10 }, "confirmed");
  const created = sigs.filter((s) => !s.err).at(-1);
  return { ...decodeIntent(intent, acc.data), sig: created?.signature ?? null };
}
