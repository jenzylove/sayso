import "server-only";
import { pajSession } from "./env";

const BASE = "https://api.paj.cash";

async function call<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const res = await fetch(BASE + path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(auth ? { Authorization: `Bearer ${pajSession()}` } : {}),
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`PAJ ${path} ${res.status}: ${(body as { message?: string }).message ?? "request failed"}`);
  return body as T;
}

let rateCache: { at: number; rate: number } | null = null;

/** Live PAJ off ramp rate, naira per 1 USD. Cached for 60 seconds. Throws if PAJ cannot be read. */
export async function offrampRate(): Promise<number> {
  if (rateCache && Date.now() - rateCache.at < 60_000) return rateCache.rate;
  const r = await call<{ offRampRate?: { rate?: number } }>("/pub/rate", {}, false);
  const rate = r.offRampRate?.rate;
  if (!rate || !(rate > 0)) throw new Error("PAJ did not return an off ramp rate");
  rateCache = { at: Date.now(), rate };
  return rate;
}

export type Bank = { id: string; name: string; code: string };
let bankCache: { at: number; banks: Bank[] } | null = null;
export async function banks(): Promise<Bank[]> {
  if (bankCache && Date.now() - bankCache.at < 3_600_000) return bankCache.banks;
  const list = await call<Array<{ id: string; name: string; code: string }>>("/pub/bank");
  const out = list.filter((b) => b?.id && b?.name).map((b) => ({ id: b.id, name: b.name.trim(), code: b.code })).sort((a, b) => a.name.localeCompare(b.name));
  bankCache = { at: Date.now(), banks: out };
  return out;
}

/** The account name registered at the bank, read through PAJ. */
export async function resolveAccount(bankId: string, accountNumber: string) {
  const q = new URLSearchParams({ bankId, accountNumber });
  return call<{ accountName: string; accountNumber: string; bank: { id: string; name: string } }>(
    `/pub/bank-account/confirm/?${q.toString()}`,
  );
}

export type OfframpOrder = { id: string; address: string; amount: number; fiatAmount: number; rate: number; fee: number };

/** A PAJ order paying exact naira to a bank account; returns the one time Solana deposit address. */
export async function createOfframpOrder(p: { bankId: string; accountNumber: string; fiatAmount?: number; amount?: number; mint: string; webhookURL: string }) {
  return call<OfframpOrder>("/pub/offramp", {
    method: "POST",
    body: JSON.stringify({
      bank: p.bankId, accountNumber: p.accountNumber, currency: "NGN",
      ...(p.amount !== undefined ? { amount: p.amount } : { fiatAmount: p.fiatAmount }),
      mint: p.mint, chain: "SOLANA", webhookURL: p.webhookURL,
    }),
  });
}

export async function getOrder(id: string) {
  return call<{ id: string; status: string; signature?: string; fiatAmount: number }>(`/pub/transactions/${id}`);
}
