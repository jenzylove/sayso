import { PublicKey } from "@solana/web3.js";
import { SAYSO_PROGRAM_ID, SEEDS } from "./constants";

export const guardPda = (multisig: PublicKey) =>
  PublicKey.findProgramAddressSync([SEEDS.guard, multisig.toBuffer()], SAYSO_PROGRAM_ID)[0];

export const memberPda = (multisig: PublicKey) =>
  PublicKey.findProgramAddressSync([SEEDS.member, multisig.toBuffer()], SAYSO_PROGRAM_ID)[0];

/** Sayso's own count of today's spend for one smart account. */
export const dailyPda = (multisig: PublicKey) =>
  PublicKey.findProgramAddressSync([SEEDS.daily, multisig.toBuffer()], SAYSO_PROGRAM_ID)[0];

export function intentPda(multisig: PublicKey, callId: Buffer): PublicKey {
  if (callId.length !== 16) throw new Error("call id must be 16 bytes");
  return PublicKey.findProgramAddressSync([SEEDS.intent, multisig.toBuffer(), callId], SAYSO_PROGRAM_ID)[0];
}
