-- Penny check: an agent proves he controls the bank account by typing back a small random amount
-- Sayso sent to it. Only a hash of the amount is stored. Agents stay inactive until verified.
alter table public.agents add column if not exists verify_hash text;
alter table public.agents add column if not exists verify_attempts int not null default 0;
alter table public.agents add column if not exists verified_at timestamptz;
alter table public.agents add column if not exists verify_order text;
-- Agents that existed before the check: the devnet demo agents (no naira on devnet) and the
-- owner's own two mainnet test agents, which already received real naira in the owner's account.
update public.agents set verified_at = coalesce(verified_at, now()) where code in ('MUSA','BAYO','KEMI','JENN43','ADAX15');
