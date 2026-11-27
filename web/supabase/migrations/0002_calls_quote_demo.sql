-- Call state for the voice tools, demo families on devnet, agent bank ids for PAJ.

alter table public.calls add column if not exists quote jsonb;
alter table public.calls add column if not exists pin_ok boolean not null default false;
alter table public.calls add column if not exists pin_ok_at timestamptz;
alter table public.calls add column if not exists agent_id uuid references public.agents (id) on delete restrict;

-- Squads spending limit currently in force for this family.
alter table public.families add column if not exists spending_limit text;
-- Devnet demo families only: the demo son key lives server side so a visitor can
-- play the son without a wallet. Never set on mainnet (enforced below).
alter table public.families add column if not exists demo_son_secret text;
alter table public.families drop constraint if exists families_demo_son_devnet_only;
alter table public.families add constraint families_demo_son_devnet_only
  check (demo_son_secret is null or network = 'devnet');

alter table public.agents add column if not exists bank_id text;
alter table public.agents add column if not exists account_number text;
