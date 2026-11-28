-- Separate capabilities: the son's token (read, approve, pause, demo attacks) and mum's call token
-- (start a call only). Only SHA-256 hashes are stored.
alter table public.families add column if not exists son_token_hash text;
alter table public.families add column if not exists call_token_hash text;
create unique index if not exists families_call_token_idx on public.families (call_token_hash) where call_token_hash is not null;
