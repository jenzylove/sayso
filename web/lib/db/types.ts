// Hand written row types matching supabase/migrations/0001_init.sql.
// bigint columns arrive from PostgREST as numbers or strings; they are typed as string
// here and converted with BigInt in repo.ts helpers. numeric (rate) is number | string.

export type Network = "devnet" | "mainnet";
export type Language = "en" | "yo" | "ha" | "ig" | "pcm";
export type Channel = "web" | "phone";
export type CallOutcome = "paid" | "refused" | "no_payment" | "error";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type PayoutStatus = "pending" | "confirmed" | "failed";
export type Offramp = "none" | "paj" | "paycrest";

/** A bigint column as a decimal string (USDC base units or whole naira). */
export type Bigintish = string;

export interface FamilyRow {
  id: string;
  created_at: string;
  updated_at: string;
  son_name: string;
  son_phone: string;
  son_wallet: string;
  mum_name: string;
  mum_phone: string;
  mum_language: Language;
  voice_id: string | null;
  multisig: string;
  vault: string;
  guard: string;
  network: Network;
  mint: string;
  daily_cap: Bigintish;
  max_per_call: Bigintish;
  pin_hash: string | null;
  pin_salt: string | null;
  pin_failures: number;
  locked: boolean;
}

export interface AgentRow {
  id: string;
  created_at: string;
  code: string;
  display_name: string;
  bank_name: string;
  account_name: string;
  account_last4: string;
  payout_address: string;
  fee_naira: Bigintish;
  network: Network;
  active: boolean;
}

export interface FamilyAgentRow {
  id: string;
  created_at: string;
  updated_at: string;
  family_id: string;
  agent_id: string;
  status: ApprovalStatus;
  proposal_tx: string | null;
  approved_tx: string | null;
}

export interface CallRow {
  id: string;
  created_at: string;
  family_id: string;
  channel: Channel;
  conversation_id: string | null;
  started_at: string;
  ended_at: string | null;
  outcome: CallOutcome | null;
  transcript: unknown | null;
}

export interface PayoutRow {
  id: string;
  created_at: string;
  updated_at: string;
  call_id: string;
  family_id: string;
  agent_id: string;
  naira_cash: Bigintish;
  naira_fee: Bigintish;
  usdc_amount: Bigintish;
  rate: number | string;
  intent_pda: string | null;
  tx_sig: string | null;
  status: PayoutStatus;
  error: string | null;
  confirmed_at: string | null;
  offramp: Offramp;
  offramp_ref: string | null;
  naira_credited_at: string | null;
}

export interface EventRow {
  id: string;
  created_at: string;
  family_id: string | null;
  kind: string;
  data: Record<string, unknown>;
}

export interface DrillRow {
  id: string;
  created_at: string;
  name: string;
  expected: string;
  actual: string;
  passed: boolean;
  tx_sig: string | null;
  network: Network;
  ran_at: string;
}

export type AgentWithApproval = AgentRow & {
  status: ApprovalStatus;
  proposal_tx: string | null;
  approved_tx: string | null;
};
