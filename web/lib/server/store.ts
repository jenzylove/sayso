import "server-only";
import { db } from "@/lib/db/client";

/** Call state the voice tools need (migration 0002). */
export type CallQuote = {
  agent_id: string;
  agent_code: string;
  cash_naira: string;
  fee_naira: string;
  total_naira: string;
  usdc: string;
  rate: number;
  quoted_at: string;
};

export type CallState = {
  id: string;
  family_id: string;
  channel: "web" | "phone";
  quote: CallQuote | null;
  pin_ok: boolean;
  outcome: string | null;
  ended_at: string | null;
};

export async function getCall(id: string): Promise<CallState | null> {
  const { data, error } = await db()
    .from("calls")
    .select("id, family_id, channel, quote, pin_ok, outcome, ended_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`reading call: ${error.message}`);
  return (data as CallState) ?? null;
}

export async function setCallQuote(id: string, quote: CallQuote): Promise<void> {
  // A new quote clears any earlier PIN: mum confirms the exact amount she just heard.
  const { error } = await db()
    .from("calls")
    .update({ quote, agent_id: quote.agent_id, pin_ok: false, pin_ok_at: null })
    .eq("id", id);
  if (error) throw new Error(`saving quote: ${error.message}`);
}

export async function setPinOk(id: string): Promise<void> {
  const { error } = await db().from("calls").update({ pin_ok: true, pin_ok_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(`saving PIN result: ${error.message}`);
}

export async function setConversationId(id: string, conversationId: string): Promise<void> {
  const { error } = await db().from("calls").update({ conversation_id: conversationId }).eq("id", id);
  if (error) throw new Error(`saving conversation id: ${error.message}`);
}

export async function setFamilySpendingLimit(familyId: string, spendingLimit: string): Promise<void> {
  const { error } = await db().from("families").update({ spending_limit: spendingLimit }).eq("id", familyId);
  if (error) throw new Error(`saving spending limit: ${error.message}`);
}

export type FamilyChain = {
  id: string;
  mum_name: string;
  son_name: string;
  mum_language: string;
  multisig: string;
  vault: string;
  mint: string;
  spending_limit: string | null;
  network: "devnet" | "mainnet";
  locked: boolean;
  pin_hash: string | null;
  pin_salt: string | null;
  demo_son_secret: string | null;
  daily_cap: string;
  max_per_call: string;
};

export async function getFamilyChain(id: string): Promise<FamilyChain | null> {
  const { data, error } = await db()
    .from("families")
    .select("id, mum_name, son_name, mum_language, multisig, vault, mint, spending_limit, network, locked, pin_hash, pin_salt, demo_son_secret, daily_cap, max_per_call")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`reading family: ${error.message}`);
  if (!data) return null;
  const d = data as Record<string, unknown>;
  return { ...(d as unknown as FamilyChain), daily_cap: String(d.daily_cap), max_per_call: String(d.max_per_call) };
}

/** Is this agent approved for this family (in our records; Squads is the real gate)? */
export async function approvalStatus(familyId: string, agentId: string): Promise<"approved" | "pending" | "rejected" | "none"> {
  const { data, error } = await db()
    .from("family_agents")
    .select("status")
    .eq("family_id", familyId)
    .eq("agent_id", agentId)
    .maybeSingle();
  if (error) throw new Error(`reading approval: ${error.message}`);
  return ((data as { status?: string } | null)?.status as "approved" | "pending" | "rejected") ?? "none";
}

export async function approvedAgentAddresses(familyId: string): Promise<string[]> {
  const { data, error } = await db()
    .from("family_agents")
    .select("status, agents(payout_address)")
    .eq("family_id", familyId)
    .eq("status", "approved");
  if (error) throw new Error(`reading approved agents: ${error.message}`);
  return ((data ?? []) as unknown as Array<{ agents: { payout_address: string } | null }>)
    .map((r) => r.agents?.payout_address)
    .filter((a): a is string => !!a);
}
