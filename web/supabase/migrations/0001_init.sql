-- Sayso initial schema. Server only access: RLS is on for every table and no policies exist,
-- so only the secret (service role) key can read or write.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  son_name text not null,
  son_phone text not null,
  son_wallet text not null,
  mum_name text not null,
  mum_phone text not null,
  mum_language text not null default 'en' check (mum_language in ('en','yo','ha','ig','pcm')),
  voice_id text,
  multisig text not null,
  vault text not null,
  guard text not null,
  network text not null check (network in ('devnet','mainnet')),
  mint text not null,
  daily_cap bigint not null check (daily_cap >= 0),
  max_per_call bigint not null check (max_per_call >= 0),
  pin_hash text,
  pin_salt text,
  pin_failures int not null default 0 check (pin_failures >= 0),
  locked boolean not null default false
);
create index if not exists families_mum_phone_idx on public.families (mum_phone);
create index if not exists families_multisig_idx on public.families (multisig);

create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  code text not null unique,
  display_name text not null,
  bank_name text not null,
  account_name text not null,
  account_last4 text not null check (account_last4 ~ '^[0-9]{4}$'),
  payout_address text not null,
  fee_naira bigint not null default 0 check (fee_naira >= 0),
  network text not null check (network in ('devnet','mainnet')),
  active boolean not null default true
);
create index if not exists agents_payout_address_idx on public.agents (payout_address);

create table if not exists public.family_agents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  family_id uuid not null references public.families(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  proposal_tx text,
  approved_tx text,
  unique (family_id, agent_id)
);
create index if not exists family_agents_family_status_idx on public.family_agents (family_id, status);

create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  family_id uuid not null references public.families(id) on delete cascade,
  channel text not null check (channel in ('web','phone')),
  conversation_id text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  outcome text check (outcome in ('paid','refused','no_payment','error')),
  transcript jsonb
);
create index if not exists calls_family_started_idx on public.calls (family_id, started_at desc);
create index if not exists calls_conversation_idx on public.calls (conversation_id);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  call_id uuid not null unique references public.calls(id) on delete restrict,
  family_id uuid not null references public.families(id) on delete restrict,
  agent_id uuid not null references public.agents(id) on delete restrict,
  naira_cash bigint not null check (naira_cash > 0),
  naira_fee bigint not null default 0 check (naira_fee >= 0),
  usdc_amount bigint not null check (usdc_amount > 0),
  rate numeric not null check (rate > 0),
  intent_pda text,
  tx_sig text,
  status text not null default 'pending' check (status in ('pending','confirmed','failed')),
  error text,
  confirmed_at timestamptz,
  offramp text not null default 'none' check (offramp in ('none','paj','paycrest')),
  offramp_ref text,
  naira_credited_at timestamptz
);
create index if not exists payouts_family_created_idx on public.payouts (family_id, created_at desc);
create index if not exists payouts_agent_created_idx on public.payouts (agent_id, created_at desc);
create index if not exists payouts_tx_sig_idx on public.payouts (tx_sig);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  family_id uuid references public.families(id) on delete cascade,
  kind text not null,
  data jsonb not null default '{}'::jsonb
);
create index if not exists events_family_created_idx on public.events (family_id, created_at desc);
create index if not exists events_kind_idx on public.events (kind);

create table if not exists public.drills (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  expected text not null,
  actual text not null,
  passed boolean not null,
  tx_sig text,
  network text not null check (network in ('devnet','mainnet')),
  ran_at timestamptz not null default now()
);
create index if not exists drills_network_ran_idx on public.drills (network, ran_at desc);

-- updated_at triggers
drop trigger if exists families_updated_at on public.families;
create trigger families_updated_at before update on public.families
  for each row execute function public.set_updated_at();
drop trigger if exists family_agents_updated_at on public.family_agents;
create trigger family_agents_updated_at before update on public.family_agents
  for each row execute function public.set_updated_at();
drop trigger if exists payouts_updated_at on public.payouts;
create trigger payouts_updated_at before update on public.payouts
  for each row execute function public.set_updated_at();

-- Atomic wrong PIN counter. Locks payments at 3 wrong tries in a row.
create or replace function public.record_pin_failure(p_family_id uuid)
returns table (failures int, locked boolean)
language sql as $$
  update public.families f
     set pin_failures = f.pin_failures + 1,
         locked = f.locked or (f.pin_failures + 1 >= 3)
   where f.id = p_family_id
  returning f.pin_failures as failures, f.locked as locked;
$$;

-- RLS on, no policies: only the secret key (which bypasses RLS) can touch data.
alter table public.families enable row level security;
alter table public.agents enable row level security;
alter table public.family_agents enable row level security;
alter table public.calls enable row level security;
alter table public.payouts enable row level security;
alter table public.events enable row level security;
alter table public.drills enable row level security;

revoke all on function public.record_pin_failure(uuid) from public, anon, authenticated;
grant execute on function public.record_pin_failure(uuid) to service_role;
