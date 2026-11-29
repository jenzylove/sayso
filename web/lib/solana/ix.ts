import { createHash } from "node:crypto";
import { PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import { SAYSO_PROGRAM_ID, SQUADS_PROGRAM_ID, USDC_DECIMALS } from "./constants";
import { dailyPda, guardPda, intentPda, memberPda } from "./pdas";

const disc = (name: string) => createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
const u64 = (n: bigint) => {
  if (n < 0n || n > 0xffff_ffff_ffff_ffffn) throw new Error("u64 out of range");
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(n);
  return b;
};

export type FamilyKeys = { multisig: PublicKey; vault: PublicKey; spendingLimit: PublicKey; mint: PublicKey };

export function initGuardIx(p: { owner: PublicKey; multisig: PublicKey; server: PublicKey; maxPerCall: bigint }) {
  return new TransactionInstruction({
    programId: SAYSO_PROGRAM_ID,
    keys: [
      { pubkey: p.owner, isSigner: true, isWritable: true },
      { pubkey: p.multisig, isSigner: false, isWritable: false },
      { pubkey: guardPda(p.multisig), isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.concat([disc("init_guard"), p.server.toBuffer(), u64(p.maxPerCall)]),
  });
}

export function updateGuardIx(p: { owner: PublicKey; multisig: PublicKey; server?: PublicKey; maxPerCall?: bigint; paused?: boolean }) {
  const opt = (b?: Buffer) => (b ? Buffer.concat([Buffer.from([1]), b]) : Buffer.from([0]));
  return new TransactionInstruction({
    programId: SAYSO_PROGRAM_ID,
    keys: [
      { pubkey: p.owner, isSigner: true, isWritable: false },
      { pubkey: guardPda(p.multisig), isSigner: false, isWritable: true },
    ],
    data: Buffer.concat([
      disc("update_guard"),
      opt(p.server?.toBuffer()),
      opt(p.maxPerCall !== undefined ? u64(p.maxPerCall) : undefined),
      opt(p.paused !== undefined ? Buffer.from([p.paused ? 1 : 0]) : undefined),
    ]),
  });
}

/** The server closes a paid call's receipt (after 30 days) and takes its rent back. */
export function closeIntentIx(p: { server: PublicKey; multisig: PublicKey; intent: PublicKey }): TransactionInstruction {
  return new TransactionInstruction({
    programId: SAYSO_PROGRAM_ID,
    keys: [
      { pubkey: p.server, isSigner: true, isWritable: true },
      { pubkey: guardPda(p.multisig), isSigner: false, isWritable: false },
      { pubkey: p.intent, isSigner: false, isWritable: true },
    ],
    data: disc("close_intent"),
  });
}

/**
 * Returns [idempotent create of the destination token account (server pays), sayso pay].
 * Put both in the same transaction.
 */
export function payIx(p: {
  server: PublicKey;
  family: FamilyKeys;
  callId: Buffer;
  amount: bigint;
  nairaCash: bigint;
  nairaFee: bigint;
  destination: PublicKey;
}): TransactionInstruction[] {
  if (p.callId.length !== 16) throw new Error("call id must be 16 bytes");
  const { multisig, vault, spendingLimit, mint } = p.family;
  const destAta = getAssociatedTokenAddressSync(mint, p.destination);
  const vaultAta = getAssociatedTokenAddressSync(mint, vault, true);
  const create = createAssociatedTokenAccountIdempotentInstruction(p.server, destAta, p.destination, mint);
  const pay = new TransactionInstruction({
    programId: SAYSO_PROGRAM_ID,
    keys: [
      { pubkey: p.server, isSigner: true, isWritable: true },
      { pubkey: guardPda(multisig), isSigner: false, isWritable: true },
      { pubkey: intentPda(multisig, p.callId), isSigner: false, isWritable: true },
      { pubkey: memberPda(multisig), isSigner: false, isWritable: false },
      { pubkey: multisig, isSigner: false, isWritable: false },
      { pubkey: spendingLimit, isSigner: false, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: p.destination, isSigner: false, isWritable: true },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: vaultAta, isSigner: false, isWritable: true },
      { pubkey: destAta, isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SQUADS_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: dailyPda(multisig), isSigner: false, isWritable: true },
    ],
    data: Buffer.concat([disc("pay"), p.callId, u64(p.amount), Buffer.from([USDC_DECIMALS]), u64(p.nairaCash), u64(p.nairaFee)]),
  });
  return [create, pay];
}
