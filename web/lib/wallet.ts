"use client";
// The son's own wallet (Phantom or Solflare, desktop extension or the wallet's in app browser).
// We only ask it to sign a transaction Sayso built; the server checks it before sending.
import { Transaction } from "@solana/web3.js";

type Provider = {
  publicKey?: { toBase58(): string } | null;
  isConnected?: boolean;
  connect(): Promise<{ publicKey: { toBase58(): string } }>;
  signTransaction(tx: Transaction): Promise<Transaction>;
};

export function findWallet(): Provider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { phantom?: { solana?: Provider }; solflare?: Provider; solana?: Provider };
  return w.phantom?.solana ?? w.solflare ?? w.solana ?? null;
}

export async function signWithWallet(txB64: string, expectedSigner: string): Promise<string> {
  const p = findWallet();
  if (!p) throw new Error("No Solana wallet found. Open this page in Phantom or Solflare, or install the browser extension.");
  const { publicKey } = await p.connect();
  if (publicKey.toBase58() !== expectedSigner) {
    throw new Error(`This wallet (${publicKey.toBase58().slice(0, 4)}…) is not the son's wallet for this account (${expectedSigner.slice(0, 4)}…).`);
  }
  const tx = Transaction.from(Uint8Array.from(atob(txB64), (c) => c.charCodeAt(0)));
  const signed = await p.signTransaction(tx);
  const bytes = signed.serialize();
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}
