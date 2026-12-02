// Typed browser client for the Sayso HTTP API (docs/SPEC.md, "HTTP API").
// Every page talks to the server through this file only.
//
// Server envelope: { ok: true, ...fields } or { ok: false, error: { code, message } }.
// Money fields are strings of integers. Readers below accept camelCase or snake_case
// field names so the pages keep working while the routes settle.

import { saveTokens, tokensFor } from "./site";

export type Network = "devnet" | "mainnet";

export interface ApiError {
  code: string;
  message: string;
  status?: number;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: ApiError };

type Json = Record<string, unknown>;

const sonHeaders = (familyId: string): Record<string, string> => { const t = tokensFor(familyId).son; return t ? { "x-son-token": t } : {}; };

async function call(path: string, init?: RequestInit): Promise<Result<Json>> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: { code: "network", message: "Could not reach the Sayso server. Check your connection and try again." } };
  }
  let body: unknown = null;
  const text = await res.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (body && typeof body === "object" && "ok" in body) {
    const b = body as { ok: boolean; error?: Partial<ApiError> };
    if (b.ok) {
      const rest = { ...(body as Json) };
      delete rest.ok;
      return { ok: true, data: rest };
    }
    return {
      ok: false,
      error: {
        code: String(b.error?.code ?? `http_${res.status}`),
        message: String(b.error?.message ?? `The server said no (HTTP ${res.status}).`),
        status: res.status,
      },
    };
  }
  if (res.status === 404) {
    return { ok: false, error: { code: "not_live", message: "This part of Sayso is not live yet.", status: 404 } };
  }
  return {
    ok: false,
    error: { code: `http_${res.status}`, message: `The server answered with HTTP ${res.status} and no readable result.`, status: res.status },
  };
}

const post = (path: string, body: unknown, headers: Record<string, string> = {}) => call(path, { method: "POST", body: JSON.stringify(body), headers });
const get = (path: string, headers: Record<string, string> = {}) => call(path, { headers });

function map<T>(r: Result<Json>, fn: (d: Json) => T): Result<T> {
  if (!r.ok) return r;
  try {
    return { ok: true, data: fn(r.data) };
  } catch (e) {
    return { ok: false, error: { code: "bad_shape", message: `The server answered in a shape this page cannot read: ${(e as Error).message}` } };
  }
}

// ---------- tolerant field readers ----------

function field(o: unknown, ...names: string[]): unknown {
  if (!o || typeof o !== "object") return undefined;
  const r = o as Json;
  for (const n of names) if (r[n] !== undefined && r[n] !== null) return r[n];
  return undefined;
}
const str = (o: unknown, ...n: string[]): string | undefined => {
  const v = field(o, ...n);
  return v === undefined ? undefined : String(v);
};
const reqStr = (o: unknown, ...n: string[]): string => {
  const v = str(o, ...n);
  if (v === undefined) throw new Error(`missing ${n[0]}`);
  return v;
};
const bool = (o: unknown, ...n: string[]): boolean | undefined => {
  const v = field(o, ...n);
  return v === undefined ? undefined : Boolean(v);
};
const num = (o: unknown, ...n: string[]): number | undefined => {
  const v = field(o, ...n);
  if (v === undefined) return undefined;
  const x = Number(v);
  return Number.isFinite(x) ? x : undefined;
};
const arr = (o: unknown, ...n: string[]): unknown[] => {
  const v = field(o, ...n);
  return Array.isArray(v) ? v : [];
};

// ---------- explorer ----------

export function explorerTx(sig: string, network: Network = "devnet"): string {
  return `https://explorer.solana.com/tx/${sig}${network === "devnet" ? "?cluster=devnet" : ""}`;
}
export function explorerAddress(addr: string, network: Network = "devnet"): string {
  return `https://explorer.solana.com/address/${addr}${network === "devnet" ? "?cluster=devnet" : ""}`;
}

// ---------- family (son) ----------

export interface FamilyCreated {
  familyId: string;
  multisig: string;
  vault: string;
  network: Network;
  agentCode?: string;
  /** Demo families only: the PIN the server set for mum, so a visitor can play her. */
  demoPin?: string;
  sonToken?: string;
  callToken?: string;
}

export function createDemoFamily(input: { pin: string; mumName?: string; sonName?: string }): Promise<Result<FamilyCreated>> {
  return post("/api/family", input).then((r) =>
    map(r, (d) => ({
      familyId: reqStr(d, "familyId", "family_id", "id"),
      multisig: reqStr(d, "multisig"),
      vault: reqStr(d, "vault"),
      network: (str(d, "network") as Network) ?? "devnet",
      agentCode: str(d, "agentCode", "agent_code"),
      demoPin: str(d, "demoPin", "demo_pin") ?? input.pin,
      sonToken: str(d, "sonToken"),
      callToken: str(d, "callToken"),
    })),
  ).then((r) => {
    if (r.ok) saveTokens(r.data.familyId, { son: r.data.sonToken, call: r.data.callToken });
    return r;
  });
}

export interface AgentSummary {
  code: string;
  displayName: string;
  bankName?: string;
  accountName?: string;
  accountLast4?: string;
  payoutAddress?: string;
  feeNaira?: bigint;
  status: "approved" | "pending" | "rejected";
  proposalTx?: string;
  approvedTx?: string;
}

function readAgent(a: unknown, fallback: AgentSummary["status"]): AgentSummary {
  const fee = str(a, "feeNaira", "fee_naira");
  return {
    code: reqStr(a, "code", "agentCode", "agent_code"),
    displayName: str(a, "displayName", "display_name", "name") ?? reqStr(a, "code"),
    bankName: str(a, "bankName", "bank_name", "bank"),
    accountName: str(a, "accountName", "account_name"),
    accountLast4: str(a, "accountLast4", "account_last4"),
    payoutAddress: str(a, "payoutAddress", "payout_address"),
    feeNaira: fee !== undefined ? BigInt(fee) : undefined,
    status: (str(a, "status") as AgentSummary["status"]) ?? fallback,
    proposalTx: str(a, "proposalTx", "proposal_tx"),
    approvedTx: str(a, "approvedTx", "approved_tx"),
  };
}

export interface PayoutView {
  callId?: string;
  agentCode?: string;
  agentName?: string;
  nairaCash: bigint;
  nairaFee: bigint;
  usdc?: bigint;
  status: string;
  txSig?: string;
  explorerUrl?: string;
  confirmedAt?: string;
  createdAt?: string;
  error?: string;
  offramp?: string;
  offrampRef?: string;
}

function readPayout(p: unknown, network: Network): PayoutView {
  const sig = str(p, "txSig", "tx_sig");
  const usdc = str(p, "usdc", "usdcAmount", "usdc_amount");
  return {
    callId: str(p, "callId", "call_id"),
    agentCode: str(p, "agentCode", "agent_code"),
    agentName: str(p, "agentName", "agent_name", "displayName", "display_name"),
    nairaCash: BigInt(reqStr(p, "nairaCash", "naira_cash", "cashNaira", "cash_naira")),
    nairaFee: BigInt(str(p, "nairaFee", "naira_fee", "feeNaira", "fee_naira") ?? "0"),
    usdc: usdc !== undefined ? BigInt(usdc) : undefined,
    status: str(p, "status") ?? "confirmed",
    txSig: sig,
    explorerUrl: str(p, "explorerUrl", "explorer_url") ?? (sig ? explorerTx(sig, network) : undefined),
    confirmedAt: str(p, "confirmedAt", "confirmed_at"),
    createdAt: str(p, "createdAt", "created_at", "at"),
    error: str(p, "error"),
    offramp: str(p, "offramp"),
    offrampRef: str(p, "offrampRef", "offramp_ref"),
  };
}

export interface FamilyView {
  id: string;
  network: Network;
  mumName?: string;
  sonName?: string;
  multisig?: string;
  vault?: string;
  guard?: string;
  usdcBalance?: bigint;
  nairaEstimate?: bigint;
  rate?: number;
  dailyCap?: bigint;
  maxPerCall?: bigint;
  paused?: boolean;
  locked?: boolean;
  approved: AgentSummary[];
  pending: AgentSummary[];
  payouts: PayoutView[];
}

const big = (v: string | undefined) => (v !== undefined && /^-?\d+$/.test(v) ? BigInt(v) : undefined);

export function getFamily(id: string): Promise<Result<FamilyView>> {
  return get(`/api/family/${encodeURIComponent(id)}`, sonHeaders(id)).then((r) =>
    map(r, (d) => {
      const fam = field(d, "family") ?? d;
      const chain = field(d, "chain") ?? fam;
      const network = ((str(fam, "network") ?? str(d, "network")) as Network) ?? "devnet";
      const bal = field(d, "balances", "balance") ?? d;
      const guard = field(chain, "guard") ?? field(d, "guard", "guardState") ?? {};
      const agents = field(d, "agents") ?? d;
      const all = Array.isArray(agents) ? agents : null;
      const approved = all
        ? all.map((a) => readAgent(a, "approved")).filter((a) => a.status === "approved")
        : arr(agents, "approved").map((a) => readAgent(a, "approved"));
      const pending = all
        ? all.map((a) => readAgent(a, "pending")).filter((a) => a.status === "pending")
        : arr(agents, "pending").map((a) => readAgent(a, "pending"));
      return {
        id: str(fam, "id", "familyId") ?? id,
        network,
        mumName: str(fam, "mumName", "mum_name"),
        sonName: str(fam, "sonName", "son_name"),
        multisig: str(chain, "multisig") ?? str(fam, "multisig"),
        vault: str(chain, "vault") ?? str(fam, "vault"),
        guard: typeof guard === "string" ? guard : str(fam, "guard") ?? str(guard, "address"),
        usdcBalance: big(str(bal, "usdc", "usdcBalance", "vaultUsdc")),
        nairaEstimate: big(str(bal, "nairaEstimate", "naira_estimate", "naira")),
        rate: num(bal, "nairaPerUsdc", "rate"),
        dailyCap: big(str(fam, "dailyCap", "daily_cap") ?? str(d, "dailyCap", "daily_cap")),
        maxPerCall: big(str(guard, "maxPerCall", "max_per_call") ?? str(fam, "maxPerCall", "max_per_call")),
        paused: bool(guard, "paused") ?? bool(fam, "paused") ?? bool(d, "paused"),
        locked: bool(fam, "locked"),
        approved,
        pending,
        payouts: arr(d, "payouts", "recentPayouts", "recent").map((p) => readPayout(p, network)),
      };
    }),
  );
}

export function approveAgent(familyId: string, agentCode: string): Promise<Result<{ txSig?: string; explorerUrl?: string; status?: string }>> {
  return post(`/api/family/${encodeURIComponent(familyId)}/agents`, { agentCode }, sonHeaders(familyId)).then((r) =>
    map(r, (d) => {
      const sig = str(d, "txSig", "tx_sig", "tx", "approvedTx", "approved_tx");
      return {
        txSig: sig,
        explorerUrl: str(d, "explorerUrl") ?? (sig ? explorerTx(sig) : undefined),
        status: bool(d, "alreadyApproved") ? "already_approved" : str(d, "status"),
      };
    }),
  );
}

export function setPaused(familyId: string, paused: boolean): Promise<Result<{ paused: boolean; txSig?: string; explorerUrl?: string }>> {
  return post(`/api/family/${encodeURIComponent(familyId)}/pause`, { paused }, sonHeaders(familyId)).then((r) =>
    map(r, (d) => {
      const sig = str(d, "txSig", "tx_sig");
      return { paused: bool(d, "paused") ?? paused, txSig: sig, explorerUrl: str(d, "explorerUrl") ?? (sig ? explorerTx(sig) : undefined) };
    }),
  );
}

// ---------- calls ----------

export interface CallStarted {
  callId: string;
  conversationToken: string;
  agentId?: string;
  dynamicVariables?: Record<string, string | number | boolean>;
}

/** Accepts mum's call token directly (her call link), or a family id whose call token this browser holds. */
export function startCall(familyIdOrToken: string): Promise<Result<CallStarted>> {
  const callToken = /^[0-9a-f]{64}$/.test(familyIdOrToken) ? familyIdOrToken : tokensFor(familyIdOrToken).call ?? "";
  return post("/api/call/start", { callToken, channel: "web" }).then((r) =>
    map(r, (d) => {
      const dv = field(d, "dynamicVariables", "dynamic_variables");
      return {
        callId: reqStr(d, "callId", "call_id"),
        conversationToken: reqStr(d, "conversationToken", "conversation_token", "token"),
        agentId: str(d, "agentId", "agent_id"),
        dynamicVariables: dv && typeof dv === "object" ? (dv as Record<string, string | number | boolean>) : undefined,
      };
    }),
  );
}

export interface PinResult {
  accepted: boolean;
  failures: number;
  locked: boolean;
}

export function sendPin(callId: string, pin: string): Promise<Result<PinResult>> {
  return post(`/api/call/${encodeURIComponent(callId)}/pin`, { pin }).then((r) =>
    map(r, (d) => ({
      accepted: bool(d, "accepted") ?? false,
      failures: num(d, "failures") ?? 0,
      locked: bool(d, "locked") ?? false,
    })),
  );
}

export interface QuoteView {
  agentCode?: string;
  agentName?: string;
  bankName?: string;
  cashNaira: bigint;
  feeNaira: bigint;
  totalNaira: bigint;
  usdc?: bigint;
  rate?: number;
}

export interface CallState {
  status: string;
  quote?: QuoteView;
  pinAccepted?: boolean;
  payout?: { status: string; txSig?: string; explorerUrl?: string; error?: string };
}

export function getCall(callId: string): Promise<Result<CallState>> {
  return get(`/api/call/${encodeURIComponent(callId)}`).then((r) =>
    map(r, (d) => {
      const q = field(d, "quote");
      const p = field(d, "payout");
      let quote: QuoteView | undefined;
      if (q && typeof q === "object") {
        const cash = BigInt(reqStr(q, "cashNaira", "cash_naira"));
        const fee = BigInt(str(q, "feeNaira", "fee_naira") ?? "0");
        const usdc = str(q, "usdc", "usdcAmount", "usdc_amount");
        quote = {
          agentCode: str(q, "agentCode", "agent_code"),
          agentName: str(q, "agentName", "agent_name", "accountName", "account_name", "displayName"),
          bankName: str(q, "bankName", "bank_name"),
          cashNaira: cash,
          feeNaira: fee,
          totalNaira: BigInt(str(q, "totalNaira", "total_naira") ?? (cash + fee).toString()),
          usdc: usdc !== undefined && /^\d+$/.test(usdc) ? BigInt(usdc) : undefined,
          rate: num(q, "rate"),
        };
      }
      const sig = str(p, "txSig", "tx_sig");
      return {
        status: str(d, "status") ?? "unknown",
        quote,
        pinAccepted: bool(d, "pinOk", "pin_ok", "pinAccepted"),
        payout:
          p && typeof p === "object"
            ? { status: str(p, "status") ?? "pending", txSig: sig, explorerUrl: str(p, "explorerUrl", "explorer_url") ?? (sig ? explorerTx(sig) : undefined), error: str(p, "error") }
            : undefined,
      };
    }),
  );
}

// ---------- agents ----------

export interface Bank {
  id: string;
  name: string;
}

export function getBanks(): Promise<Result<Bank[]>> {
  return get("/api/banks").then((r) =>
    map(r, (d) =>
      arr(d, "banks", "items", "data").map((b) => ({
        id: reqStr(b, "id", "bankId", "code"),
        name: reqStr(b, "name", "bankName"),
      })),
    ),
  );
}

/** Asks the bank (through PAJ) for the name on the account, without registering. */
export function resolveAccount(bankId: string, accountNumber: string): Promise<Result<{ accountName: string; bankName?: string }>> {
  return post("/api/agent/register", { bankId, accountNumber, confirmOnly: true }).then((r) =>
    map(r, (d) => ({ accountName: reqStr(d, "accountName", "account_name"), bankName: str(d, "bankName") })),
  );
}

export function registerAgent(input: { bankId: string; accountNumber: string; payoutAddress: string; displayName: string }): Promise<Result<{ code: string; accountName: string; bankCheck?: string }>> {
  return post("/api/agent/register", input).then((r) =>
    map(r, (d) => ({ code: reqStr(d, "code", "agentCode"), accountName: reqStr(d, "accountName", "account_name"), bankCheck: str(d, "bankCheck") })),
  );
}

export function verifyAgentBank(code: string, amount: number): Promise<Result<{ verified: boolean }>> {
  return post("/api/agent/verify", { code, amount }).then((r) => map(r, (d) => ({ verified: bool(d, "verified") ?? false })));
}

export interface AgentProfile {
  code: string;
  displayName: string;
  bankName?: string;
  maskedAccount?: string;
  accountName?: string;
  payoutAddress?: string;
  network: Network;
  feeNaira?: bigint;
}

export function getAgent(code: string): Promise<Result<AgentProfile>> {
  return get(`/api/agent/${encodeURIComponent(code)}`).then((r) =>
    map(r, (d) => {
      const a = field(d, "agent") ?? d;
      const last4 = str(a, "accountLast4", "account_last4");
      const fee = str(a, "feeNaira", "fee_naira");
      return {
        code: reqStr(a, "code"),
        displayName: str(a, "displayName", "display_name") ?? reqStr(a, "code"),
        bankName: str(a, "bankName", "bank_name"),
        maskedAccount: str(a, "maskedAccount", "masked_account", "account") ?? (last4 ? `****${last4}` : undefined),
        accountName: str(a, "accountName", "account_name"),
        payoutAddress: str(a, "payoutAddress", "payout_address"),
        network: (str(a, "network") as Network) ?? (str(d, "network") as Network) ?? "devnet",
        feeNaira: fee !== undefined ? BigInt(fee) : undefined,
      };
    }),
  );
}

export function getAgentFeed(code: string, network: Network = "devnet"): Promise<Result<PayoutView[]>> {
  return get(`/api/agent/${encodeURIComponent(code)}/feed`).then((r) =>
    map(r, (d) => arr(d, "items", "payments", "payouts", "feed").map((p) => readPayout(p, network))),
  );
}

export interface CashoutPrepared {
  transaction: string; // base64 serialized transaction, server is fee payer
  orderId: string;
  nairaAmount?: bigint;
  usdc?: bigint;
}

export function prepareCashout(code: string): Promise<Result<CashoutPrepared>> {
  return post(`/api/agent/${encodeURIComponent(code)}/cashout/prepare`, {}).then((r) =>
    map(r, (d) => ({
      transaction: reqStr(d, "transaction", "tx"),
      orderId: reqStr(d, "orderId", "order_id", "reference"),
      nairaAmount: big(str(d, "nairaAmount", "naira_amount", "naira")),
      usdc: big(str(d, "usdc", "usdcAmount")),
    })),
  );
}

export function submitCashout(code: string, orderId: string, signedTransaction: string): Promise<Result<{ txSig: string; explorerUrl?: string }>> {
  return post(`/api/agent/${encodeURIComponent(code)}/cashout/submit`, { orderId, transaction: signedTransaction }).then((r) =>
    map(r, (d) => {
      const sig = reqStr(d, "txSig", "tx_sig");
      return { txSig: sig, explorerUrl: str(d, "explorerUrl") ?? explorerTx(sig, "mainnet") };
    }),
  );
}

// ---------- proof ----------

export type Attack = "attacker_address" | "over_limit" | "replay" | "unapproved_agent" | "drain_vault";

export interface HackResult {
  refused: boolean;
  error: string;
  name?: string;
  expected?: string;
  passed?: boolean;
  txSig?: string;
  explorerUrl?: string;
}

export function runHack(familyId: string, attack: Attack): Promise<Result<HackResult>> {
  return post("/api/proof/hack", { familyId, attack }, sonHeaders(familyId)).then((r) =>
    map(r, (d) => {
      const sig = str(d, "txSig", "tx_sig");
      const err = field(d, "error");
      return {
        refused: bool(d, "refused") ?? false,
        error: typeof err === "string" ? err : str(err, "name", "code", "message") ?? "unknown",
        name: str(d, "name"),
        expected: str(d, "expected"),
        passed: bool(d, "passed"),
        txSig: sig,
        explorerUrl: str(d, "explorerUrl", "explorer_url") ?? (sig ? explorerTx(sig) : undefined),
      };
    }),
  );
}

export interface Drill {
  name: string;
  expected: string;
  actual: string;
  passed: boolean;
  txSig?: string;
  explorerUrl?: string;
  network: Network;
  ranAt?: string;
}

export function getDrills(): Promise<Result<Drill[]>> {
  return get("/api/proof/drills").then((r) =>
    map(r, (d) =>
      arr(d, "drills", "items").map((x) => {
        const network = (str(x, "network") as Network) ?? "devnet";
        const sig = str(x, "txSig", "tx_sig");
        return {
          name: reqStr(x, "name"),
          expected: str(x, "expected") ?? "",
          actual: str(x, "actual") ?? "",
          passed: bool(x, "passed") ?? false,
          txSig: sig,
          explorerUrl: str(x, "explorerUrl", "explorer_url") ?? (sig ? explorerTx(sig, network) : undefined),
          network,
          ranAt: str(x, "ranAt", "ran_at", "at"),
        };
      }),
    ),
  );
}

export interface Cashout extends Omit<PayoutView, "nairaCash"> {
  nairaCash?: bigint;
  agentCity?: string;
  secondsToAlert?: number;
}

export function getCashouts(): Promise<Result<Cashout[]>> {
  return get("/api/proof/cashouts").then((r) =>
    map(r, (d) =>
      arr(d, "cashouts", "items").map((x) => {
        const n = str(x, "nairaCash", "naira_cash");
        return {
        ...readPayout({ ...(x as object), nairaCash: n ?? "0" }, "mainnet"),
        nairaCash: n !== undefined && /^[0-9]+$/.test(n) ? BigInt(n) : undefined,
        agentCity: str(x, "agentCity", "city"),
        secondsToAlert: num(x, "secondsToAlert", "seconds_to_alert"),
      };
      }),
    ),
  );
}

// ---------- son's own wallet (mainnet) ----------

export type SonAction = { kind: "approve"; agentCode: string } | { kind: "pause"; paused: boolean };

/** Builds the transaction on the server, asks the son's wallet to sign it, then submits it. */
export async function signedBySon(familyId: string, action: SonAction, sign: (txB64: string, signer: string) => Promise<string>): Promise<Result<{ txSig?: string; explorerUrl?: string }>> {
  const prep = await post(`/api/family/${encodeURIComponent(familyId)}/son-tx/prepare`, action, sonHeaders(familyId));
  if (!prep.ok) return prep;
  let signed: string;
  try {
    signed = await sign(String(prep.data.tx), String(prep.data.sonWallet));
  } catch (e) {
    return { ok: false, error: { code: "wallet", message: (e as Error).message } };
  }
  const sub = await post(`/api/family/${encodeURIComponent(familyId)}/son-tx/submit`, { ...action, createKey: prep.data.createKey, tx: signed }, sonHeaders(familyId));
  if (!sub.ok) return sub;
  return { ok: true, data: { txSig: str(sub.data, "txSig"), explorerUrl: str(sub.data, "explorerUrl") } };
}
