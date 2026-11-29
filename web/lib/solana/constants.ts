import { PublicKey } from "@solana/web3.js";

export const SAYSO_PROGRAM_ID = new PublicKey("31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a");
export const SQUADS_PROGRAM_ID = new PublicKey("SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf");
export const MAINNET_USDC = new PublicKey("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");
export const MAINNET_GENESIS_HASH = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";

export const SEEDS = {
  guard: Buffer.from("guard"),
  member: Buffer.from("member"),
  intent: Buffer.from("intent"),
  daily: Buffer.from("daily"),
} as const;

export const USDC_DECIMALS = 6;
export const PAY_COMPUTE_UNITS = 400_000;
export const DEVNET_RPC = "https://api.devnet.solana.com";

export type Network = "devnet" | "mainnet";

export function getNetwork(): Network {
  const n = process.env.SAYSO_NETWORK ?? "devnet";
  if (n !== "devnet" && n !== "mainnet") throw new Error(`SAYSO_NETWORK must be devnet or mainnet, got ${n}`);
  return n;
}

export function getRpcUrl(): string {
  return process.env.SOLANA_RPC || DEVNET_RPC;
}

export function explorerTx(sig: string, network: Network = getNetwork()): string {
  return `https://explorer.solana.com/tx/${sig}${network === "devnet" ? "?cluster=devnet" : ""}`;
}

export function explorerAddress(a: PublicKey | string, network: Network = getNetwork()): string {
  return `https://explorer.solana.com/address/${a.toString()}${network === "devnet" ? "?cluster=devnet" : ""}`;
}
