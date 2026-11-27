import { z } from "zod";
import { db } from "./client";
import type {
  AgentRow,
  AgentWithApproval,
  CallOutcome,
  CallRow,
  Channel,
  DrillRow,
  EventRow,
  FamilyAgentRow,
  FamilyRow,
  Network,
  Offramp,
  PayoutRow,
} from "./types";

export const PIN_LOCK_THRESHOLD = 3;

// ---------- helpers ----------

/** Convert a bigint column value (string or number from PostgREST) to bigint. */
export function toBig(v: string | number | bigint | null | undefined): bigint {
  if (v === null || v === undefined) throw new Error("Expected a number but the column was empty.");
  if (typeof v === "bigint") return v;
  if (typeof v === "number") {
    if (!Number.isSafeInteger(v)) throw new Error(`Number ${v} is not a safe integer; cannot convert to bigint.`);
    return BigInt(v);
  }
  if (!/^-?\d+$/.test(v)) throw new Error(`"${v}" is not a whole number.`);
  return BigInt(v);
}

/** Parse the numeric rate column. */
export function toRate(v: string | number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`Bad rate value: ${v}`);
  return n;
}

const uuid = z.string().uuid();
const network = z.enum(["devnet", "mainnet"]);
const language = z.enum(["en", "yo", "ha", "ig", "pcm"]);
const channel = z.enum(["web", "phone"]);
const outcome = z.enum(["paid", "refused", "no_payment", "error"]);
const offramp = z.enum(["none", "paj", "paycrest"]);
const text = z.string().trim().min(1);

/** Whole, non negative amount. Accepts bigint, digit string or safe integer. Stored as decimal string. */
const amount = z
  .union([z.bigint(), z.string().regex(/^\d+$/, "must be a whole number"), z.number().int().safe()])
  .transform((v) => BigInt(v))
  .refine((v) => v >= 0n, "must not be negative")
  .transform((v) => v.toString());

const positiveAmount = amount.refine((v) => BigInt(v) > 0n, "must be greater than zero");

function fail(what: string, error: { message: string } | null): never {
  throw new Error(`Database error while ${what}: ${error?.message ?? "no row returned"}`);
}

type PgError = { code?: string; message: string } | null;
const isUniqueViolation = (e: PgError) => e?.code === "23505";

// ---------- families ----------

const createFamilySchema = z.object({
  sonName: text,
  sonPhone: text,
  sonWallet: text,
  mumName: text,
  mumPhone: text,
  mumLanguage: language,
  voiceId: z.string().nullish(),
  multisig: text,
  vault: text,
  guard: text,
  network,
  mint: text,
  dailyCap: positiveAmount,
  maxPerCall: positiveAmount,
});
export type CreateFamilyInput = z.input<typeof createFamilySchema>;

export async function createFamily(input: CreateFamilyInput): Promise<FamilyRow> {
  const i = createFamilySchema.parse(input);
  const { data, error } = await db()
    .from("families")
    .insert({
      son_name: i.sonName,
      son_phone: i.sonPhone,
      son_wallet: i.sonWallet,
      mum_name: i.mumName,
      mum_phone: i.mumPhone,
      mum_language: i.mumLanguage,
      voice_id: i.voiceId ?? null,
      multisig: i.multisig,
      vault: i.vault,
      guard: i.guard,
      network: i.network,
      mint: i.mint,
      daily_cap: i.dailyCap,
      max_per_call: i.maxPerCall,
    })
    .select()
    .single();
  if (error || !data) fail("creating the family", error);
  return data as FamilyRow;
}

export async function getFamily(id: string): Promise<FamilyRow | null> {
  uuid.parse(id);
  const { data, error } = await db().from("families").select("*").eq("id", id).maybeSingle();
  if (error) fail("reading the family", error);
  return (data as FamilyRow | null) ?? null;
}

export async function getFamilyByMumPhone(phone: string): Promise<FamilyRow | null> {
  const p = text.parse(phone);
  const { data, error } = await db()
    .from("families")
    .select("*")
    .eq("mum_phone", p)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) fail("looking up the family by phone", error);
  return (data as FamilyRow | null) ?? null;
}

export async function setPinHash(familyId: string, pinHash: string, pinSalt: string): Promise<void> {
  uuid.parse(familyId);
  const { error } = await db()
    .from("families")
    .update({ pin_hash: text.parse(pinHash), pin_salt: text.parse(pinSalt), pin_failures: 0, locked: false })
    .eq("id", familyId);
  if (error) fail("saving the PIN", error);
}

/** Counts a wrong PIN atomically in the database. Locks at 3 in a row. */
export async function recordPinFailure(familyId: string): Promise<{ failures: number; locked: boolean }> {
  uuid.parse(familyId);
  const { data, error } = await db().rpc("record_pin_failure", { p_family_id: familyId });
  if (error) fail("recording a wrong PIN", error);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row.failures !== "number") fail("recording a wrong PIN", { message: "family not found" });
  let locked = Boolean(row.locked);
  if (row.failures >= PIN_LOCK_THRESHOLD && !locked) {
    // Safety net: never leave a family unlocked at or past the threshold.
    await setLocked(familyId, true);
    locked = true;
  }
  return { failures: row.failures, locked };
}

export async function resetPinFailures(familyId: string): Promise<void> {
  uuid.parse(familyId);
  const { error } = await db().from("families").update({ pin_failures: 0 }).eq("id", familyId);
  if (error) fail("resetting PIN failures", error);
}

/** Lock or unlock payments. Unlocking also clears the failure count. */
export async function setLocked(familyId: string, locked: boolean): Promise<void> {
  uuid.parse(familyId);
  const patch = locked ? { locked: true } : { locked: false, pin_failures: 0 };
  const { error } = await db().from("families").update(patch).eq("id", familyId);
  if (error) fail("changing the lock", error);
}

// ---------- agents ----------

const upsertAgentSchema = z.object({
  code: text.transform((s) => s.toUpperCase()),
  displayName: text,
  bankName: text,
  accountName: text,
  accountLast4: z.string().regex(/^\d{4}$/),
  payoutAddress: text,
  feeNaira: amount,
  network,
  active: z.boolean().default(true),
});
export type UpsertAgentInput = z.input<typeof upsertAgentSchema>;

export async function upsertAgent(input: UpsertAgentInput): Promise<AgentRow> {
  const i = upsertAgentSchema.parse(input);
  const { data, error } = await db()
    .from("agents")
    .upsert(
      {
        code: i.code,
        display_name: i.displayName,
        bank_name: i.bankName,
        account_name: i.accountName,
        account_last4: i.accountLast4,
        payout_address: i.payoutAddress,
        fee_naira: i.feeNaira,
        network: i.network,
        active: i.active,
      },
      { onConflict: "code" },
    )
    .select()
    .single();
  if (error || !data) fail("saving the agent", error);
  return data as AgentRow;
}

export async function getAgentByCode(code: string, net: Network): Promise<AgentRow | null> {
  const c = text.parse(code).toUpperCase();
  network.parse(net);
  const { data, error } = await db()
    .from("agents")
    .select("*")
    .eq("code", c)
    .eq("network", net)
    .maybeSingle();
  if (error) fail("looking up the agent", error);
  return (data as AgentRow | null) ?? null;
}

type FamilyAgentJoin = Pick<FamilyAgentRow, "status" | "proposal_tx" | "approved_tx"> & {
  agents: AgentRow | AgentRow[] | null;
};

function flattenJoin(rows: FamilyAgentJoin[] | null): AgentWithApproval[] {
  const out: AgentWithApproval[] = [];
  for (const r of rows ?? []) {
    const agent = Array.isArray(r.agents) ? r.agents[0] : r.agents;
    if (!agent) continue;
    out.push({ ...agent, status: r.status, proposal_tx: r.proposal_tx, approved_tx: r.approved_tx });
  }
  return out;
}

export async function listAgentsForFamily(familyId: string): Promise<AgentWithApproval[]> {
  uuid.parse(familyId);
  const { data, error } = await db()
    .from("family_agents")
    .select("status, proposal_tx, approved_tx, agents(*)")
    .eq("family_id", familyId)
    .order("created_at", { ascending: true });
  if (error) fail("listing the family's agents", error);
  return flattenJoin(data as unknown as FamilyAgentJoin[]);
}

// ---------- family_agents ----------

/** Ask for an agent to be approved. Safe to call twice: returns the existing row. */
export async function requestAgent(
  familyId: string,
  agentId: string,
  proposalTx?: string | null,
): Promise<FamilyAgentRow> {
  uuid.parse(familyId);
  uuid.parse(agentId);
  const { data, error } = await db()
    .from("family_agents")
    .insert({ family_id: familyId, agent_id: agentId, status: "pending", proposal_tx: proposalTx ?? null })
    .select()
    .single();
  if (isUniqueViolation(error)) {
    const existing = await db()
      .from("family_agents")
      .select("*")
      .eq("family_id", familyId)
      .eq("agent_id", agentId)
      .single();
    if (existing.error || !existing.data) fail("reading the existing agent request", existing.error);
    return existing.data as FamilyAgentRow;
  }
  if (error || !data) fail("requesting the agent", error);
  return data as FamilyAgentRow;
}

export async function markAgentApproved(familyId: string, agentId: string, approvedTx: string): Promise<FamilyAgentRow> {
  uuid.parse(familyId);
  uuid.parse(agentId);
  const { data, error } = await db()
    .from("family_agents")
    .update({ status: "approved", approved_tx: text.parse(approvedTx) })
    .eq("family_id", familyId)
    .eq("agent_id", agentId)
    .select()
    .single();
  if (error || !data) fail("approving the agent", error);
  return data as FamilyAgentRow;
}

export async function listPending(familyId: string): Promise<AgentWithApproval[]> {
  uuid.parse(familyId);
  const { data, error } = await db()
    .from("family_agents")
    .select("status, proposal_tx, approved_tx, agents(*)")
    .eq("family_id", familyId)
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  if (error) fail("listing pending agents", error);
  return flattenJoin(data as unknown as FamilyAgentJoin[]);
}

// ---------- calls ----------

export async function startCall(
  id: string,
  familyId: string,
  ch: Channel,
  conversationId?: string | null,
): Promise<CallRow> {
  uuid.parse(id);
  uuid.parse(familyId);
  channel.parse(ch);
  const { data, error } = await db()
    .from("calls")
    .insert({ id, family_id: familyId, channel: ch, conversation_id: conversationId ?? null })
    .select()
    .single();
  if (error || !data) fail("starting the call", error);
  return data as CallRow;
}

export async function endCall(id: string, out: CallOutcome, transcript?: unknown): Promise<CallRow> {
  uuid.parse(id);
  outcome.parse(out);
  const patch: Record<string, unknown> = { ended_at: new Date().toISOString(), outcome: out };
  if (transcript !== undefined) patch.transcript = transcript;
  const { data, error } = await db().from("calls").update(patch).eq("id", id).select().single();
  if (error || !data) fail("ending the call", error);
  return data as CallRow;
}

// ---------- payouts ----------

const pendingPayoutSchema = z.object({
  callId: uuid,
  familyId: uuid,
  agentId: uuid,
  nairaCash: positiveAmount,
  nairaFee: amount,
  usdcAmount: positiveAmount,
  rate: z.number().positive().finite(),
});
export type PendingPayoutInput = z.input<typeof pendingPayoutSchema>;

export type CreatePayoutResult =
  | { alreadyPaid: false; payout: PayoutRow }
  | { alreadyPaid: true; payout: PayoutRow };

/** One payout per call. If one already exists, nothing is written and the existing row is returned. */
export async function createPendingPayout(input: PendingPayoutInput): Promise<CreatePayoutResult> {
  const i = pendingPayoutSchema.parse(input);
  const { data, error } = await db()
    .from("payouts")
    .insert({
      call_id: i.callId,
      family_id: i.familyId,
      agent_id: i.agentId,
      naira_cash: i.nairaCash,
      naira_fee: i.nairaFee,
      usdc_amount: i.usdcAmount,
      rate: i.rate,
      status: "pending",
    })
    .select()
    .single();
  if (isUniqueViolation(error)) {
    const existing = await getPayoutByCall(i.callId);
    if (!existing) fail("reading the existing payout", { message: "duplicate reported but no row found" });
    return { alreadyPaid: true, payout: existing };
  }
  if (error || !data) fail("creating the payout", error);
  return { alreadyPaid: false, payout: data as PayoutRow };
}

export async function confirmPayout(callId: string, txSig: string, intentPda: string): Promise<PayoutRow> {
  uuid.parse(callId);
  const { data, error } = await db()
    .from("payouts")
    .update({
      status: "confirmed",
      tx_sig: text.parse(txSig),
      intent_pda: text.parse(intentPda),
      confirmed_at: new Date().toISOString(),
      error: null,
    })
    .eq("call_id", callId)
    .select()
    .single();
  if (error || !data) fail("confirming the payout", error);
  return data as PayoutRow;
}

export async function failPayout(callId: string, errorMessage: string): Promise<PayoutRow> {
  uuid.parse(callId);
  const { data, error } = await db()
    .from("payouts")
    .update({ status: "failed", error: text.parse(errorMessage) })
    .eq("call_id", callId)
    .select()
    .single();
  if (error || !data) fail("marking the payout failed", error);
  return data as PayoutRow;
}

export async function getPayoutByCall(callId: string): Promise<PayoutRow | null> {
  uuid.parse(callId);
  const { data, error } = await db().from("payouts").select("*").eq("call_id", callId).maybeSingle();
  if (error) fail("reading the payout", error);
  return (data as PayoutRow | null) ?? null;
}

export async function listPayouts(familyId: string, limit = 20): Promise<PayoutRow[]> {
  uuid.parse(familyId);
  const n = z.number().int().min(1).max(200).parse(limit);
  const { data, error } = await db()
    .from("payouts")
    .select("*")
    .eq("family_id", familyId)
    .order("created_at", { ascending: false })
    .limit(n);
  if (error) fail("listing payouts", error);
  return (data ?? []) as PayoutRow[];
}

/** For the agent screen: payouts to this agent created in the last N minutes, newest first. */
export async function listRecentPayoutsForAgent(agentId: string, sinceMinutes: number): Promise<PayoutRow[]> {
  uuid.parse(agentId);
  const m = z.number().positive().max(60 * 24 * 7).parse(sinceMinutes);
  const since = new Date(Date.now() - m * 60_000).toISOString();
  const { data, error } = await db()
    .from("payouts")
    .select("*")
    .eq("agent_id", agentId)
    .gte("created_at", since)
    .order("created_at", { ascending: false });
  if (error) fail("listing recent payouts for the agent", error);
  return (data ?? []) as PayoutRow[];
}

export async function setOfframp(
  callId: string,
  off: Offramp,
  ref: string | null,
  creditedAt: Date | string | null,
): Promise<PayoutRow> {
  uuid.parse(callId);
  offramp.parse(off);
  const credited = creditedAt === null ? null : new Date(creditedAt).toISOString();
  const { data, error } = await db()
    .from("payouts")
    .update({ offramp: off, offramp_ref: ref, naira_credited_at: credited })
    .eq("call_id", callId)
    .select()
    .single();
  if (error || !data) fail("saving the off ramp", error);
  return data as PayoutRow;
}

// ---------- events and drills ----------

export async function logEvent(familyId: string | null, kind: string, data: Record<string, unknown> = {}): Promise<EventRow> {
  if (familyId !== null) uuid.parse(familyId);
  const k = text.parse(kind);
  // JSON cannot hold bigint; store as decimal strings so callers can pass raw amounts.
  const safe = JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
  const { data: row, error } = await db()
    .from("events")
    .insert({ family_id: familyId, kind: k, data: safe })
    .select()
    .single();
  if (error || !row) fail("logging an event", error);
  return row as EventRow;
}

const drillSchema = z.object({
  name: text,
  expected: text,
  actual: z.string(),
  passed: z.boolean(),
  txSig: z.string().nullish(),
  network,
});
export type RecordDrillInput = z.input<typeof drillSchema>;

export async function recordDrill(input: RecordDrillInput): Promise<DrillRow> {
  const i = drillSchema.parse(input);
  const { data, error } = await db()
    .from("drills")
    .insert({
      name: i.name,
      expected: i.expected,
      actual: i.actual,
      passed: i.passed,
      tx_sig: i.txSig ?? null,
      network: i.network,
    })
    .select()
    .single();
  if (error || !data) fail("recording the drill", error);
  return data as DrillRow;
}

export async function listDrills(net: Network): Promise<DrillRow[]> {
  network.parse(net);
  const { data, error } = await db()
    .from("drills")
    .select("*")
    .eq("network", net)
    .order("ran_at", { ascending: false });
  if (error) fail("listing drills", error);
  return (data ?? []) as DrillRow[];
}
