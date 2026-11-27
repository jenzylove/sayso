# Sayso build spec (shared interfaces)

Everything a builder needs to work on one part without breaking another. The PRD says what and why; this file says exactly how the parts connect.

## Layout

```
program/            Anchor program `sayso` (done, devnet 31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a)
web/                Next.js (App Router, TypeScript, strict). Deployed to Vercel, root dir `web`.
  lib/solana/       Chain code: PDAs, instruction builders, setup flows, reads. Server side only.
  lib/core/         Pure functions, no network: quote math, PIN hashing, call ids, formatting.
  lib/db/           Supabase data layer (server side, service key).
  supabase/migrations/  SQL migrations.
  app/api/tools/*   ElevenLabs server tool webhooks (later phase).
  scripts/          One off scripts (devnet setup, demo seed).
```

## Chain facts

- Squads v4 program `SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf`, SDK `@sqds/multisig@2.1.4`, `@solana/web3.js@1`, `@solana/spl-token@0.4`.
- Sayso program id `31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a`. IDL: `program/idl/sayso.json`. Instruction data = 8 byte discriminator `sha256("global:<name>")[..8]` + borsh args. Working hand rolled builders for all three instructions are in `program/tests/sayso.test.ts`; copy them, keep account order exactly.
- PDAs (program = sayso): guard `["guard", multisig]`, member `["member", multisig]`, intent `["intent", multisig, call_id(16 bytes)]`.
- Intent account layout after the 8 byte discriminator: guard 32 | call_id 16 | destination 32 | mint 32 | amount u64 | naira_cash u64 | naira_fee u64 | slot u64 | unix_time i64 | bump u8.
- Guard layout after discriminator: multisig 32 | owner 32 | server 32 | max_per_call u64 | paused u8 | payouts u64 | bump u8 | member_bump u8.
- Setup order for one mum (all signed by the son key unless stated):
  1. `multisigCreateV2`: members = [son, all permissions], threshold 1, timeLock 0, configAuthority null.
  2. Vault = Squads vault PDA index 0. Create the vault's USDC ATA (allowOwnerOffCurve).
  3. `init_guard(server, max_per_call)` signed by the son.
  4. Config transaction `AddSpendingLimit`: members = [sayso member PDA], destinations = approved agent payout wallets, mint = USDC, period Day, amount = daily cap. Then proposalCreate, proposalApprove, configTransactionExecute (with `rentPayer`, `spendingLimits: [pda]`).
  5. Approving a new agent = one config transaction with `RemoveSpendingLimit` (old) + `AddSpendingLimit` (new list, new createKey). Note: the day's spend counter resets with a new limit.
- Pay: server signs `sayso::pay(call_id, amount, decimals=6, naira_cash, naira_fee)`; compute budget 400k units. The destination's USDC ATA must already exist (create it idempotently in the same tx, server pays).
- Devnet USDC: a test mint we create (labelled "test USDC"), 6 decimals. Mainnet USDC `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` (not used yet).
- Devnet payer for scripts and tests: keypair file at `C:\Users\LENOVO\sayso-launch\keys\devnet-payer.json` (1.5 devnet SOL). Never copy key files into the repo. Use RPC `https://api.devnet.solana.com`; the RPC airdrop is closed.

## Money and units

- USDC amounts are `bigint` base units (6 decimals) everywhere in code. Naira amounts are whole naira `bigint`.
- Rate: naira per 1 USDC, a number read live from the off ramp (PAJ) when available; never hardcoded in product copy. In tests pass it in.
- Quote: mum asks `cash` naira at an agent with `fee` naira. Total naira = cash + fee. USDC = ceil((cash + fee) / rate * 1e6) base units. Return both, and the rate used.

## PIN

- 4 to 6 digits, entered on the phone keypad (DTMF) or the web keypad.
- Stored as `scrypt(pin, salt, N=16384, r=8, p=1, keylen=32)` hex with a random 16 byte salt. Compare in constant time.
- 3 wrong tries in a row locks payments for that mum until the son unlocks (stored in DB; the son is alerted).

## Call ids

- Each phone or web call has a UUID (v4). `call_id` on chain = the 16 raw bytes of that UUID. One call can produce at most one payment.

## Database (Supabase Postgres)

Tables (all with `id uuid primary key default gen_random_uuid()` and `created_at timestamptz default now()` unless noted). RLS enabled on every table with no public policies; only the server (secret key) reads and writes. Public pages read through API routes.

- `families`: son_name, son_phone, son_wallet (the son's Solana pubkey), mum_name, mum_phone, mum_language (`en`|`yo`|`ha`|`ig`|`pcm`), voice_id (ElevenLabs), multisig, vault, guard, network (`devnet`|`mainnet`), mint, daily_cap (bigint base units), max_per_call (bigint), pin_hash, pin_salt, pin_failures int default 0, locked bool default false.
- `agents`: code (unique short text like `MUSA42`), display_name, bank_name, account_name (as registered at the bank), account_last4, payout_address (Solana wallet), fee_naira bigint, network, active bool.
- `family_agents`: family_id, agent_id, status (`pending`|`approved`|`rejected`), proposal_tx text, approved_tx text, unique(family_id, agent_id).
- `calls`: id = the call UUID, family_id, channel (`web`|`phone`), conversation_id (ElevenLabs), started_at, ended_at, outcome (`paid`|`refused`|`no_payment`|`error`), transcript jsonb.
- `payouts`: call_id unique references calls, family_id, agent_id, naira_cash bigint, naira_fee bigint, usdc_amount bigint, rate numeric, intent_pda, tx_sig, status (`pending`|`confirmed`|`failed`), error text, confirmed_at, offramp (`none`|`paj`|`paycrest`), offramp_ref text, naira_credited_at timestamptz.
- `events`: family_id, kind (text, e.g. `pin_wrong`, `agent_pending`, `cap_reached`, `arrival`, `theft_refused`), data jsonb.
- `drills`: name, expected text, actual text, passed bool, tx_sig text, network, ran_at.

## Rules for every builder

- No fake states, no hardcoded results, no placeholder numbers that look real. If a source can't be read, return an error that says so.
- No secrets in the repo. Read env vars only: `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `ELEVENLABS_API_KEY`, `PAJ_API_KEY`, `SAYSO_SERVER_KEY` (base58 secret of the server key), `SOLANA_RPC`.
- Plain English in all user facing text; no dashes or hyphenated words in copy.
- Tests next to the code (`*.test.ts`, vitest). Every pure function has tests.

## Live URLs

- Production: https://sayso-ten.vercel.app (later `sayso.jdollar.site`). Deploy with `vercel deploy --prod` from `web/` (git deploys are off).

## Agent wallet (decision Nov 27)

- An agent registers on `/agent`: bank (PAJ bank list), account number; PAJ resolves the registered account name. The page creates a Solana keypair in the browser (`localStorage["sayso.agent.key"]`, exportable) and sends only the public key. The agent's `payout_address` = that public key. The son approves that address.
- Payment lands in the agent wallet's USDC account. The agent page polls `/api/agent/[code]/feed` and shows each payment the moment it confirms.
- Cash out (mainnet only): page asks `/api/agent/[code]/cashout/prepare` with the amount; server creates a PAJ offramp order for the exact naira to the agent's registered bank and returns a transaction (server is fee payer) moving that USDC from the agent's ATA to the PAJ deposit address. The page signs it with the agent key and posts it to `/api/agent/[code]/cashout/submit`; the server checks it is exactly that one transfer, co-signs as fee payer, sends. On devnet the page says plainly that no naira moves.

## HTTP API (Next.js route handlers, JSON)

All responses: `{ ok: true, ... }` or `{ ok: false, error: { code, message } }`. Money fields are strings of integers (bigint safe).

Voice and calls
- `POST /api/call/start` `{ familyId, channel: "web" }` -> `{ callId, conversationToken, agentId }` creates the `calls` row and an ElevenLabs conversation token with dynamic variables `call_id`, `mum_name`, `son_name`, `language`.
- `POST /api/call/[callId]/pin` `{ pin }` -> `{ accepted: boolean, failures, locked }` (keypad on the web call page; the PIN never goes through the voice model).
- `GET /api/call/[callId]` -> call state: `{ status, quote?, payout?: { status, txSig, explorerUrl } }` for the live call screen.

ElevenLabs server tools (POST, header `x-sayso-tool-secret`, body includes `call_id`)
- `/api/tools/lookup-agent` `{ call_id, agent_code }` -> `{ found, approved, account_name, bank_name, fee_naira, spoken }`
- `/api/tools/quote` `{ call_id, agent_code, cash_naira }` -> `{ cash_naira, fee_naira, total_naira, usdc, rate, spoken }` and stores the quote on the call
- `/api/tools/pay` `{ call_id }` -> pays the stored quote if the keypad PIN for this call was accepted; `{ paid, tx_sig, spoken }` or `{ paid:false, reason, spoken }`
- `/api/tools/balance` `{ call_id }` -> `{ usdc, naira_estimate, spoken }`
- `/api/tools/recent` `{ call_id }` -> `{ items:[...], spoken }`

Family (son)
- `POST /api/family` create a demo family on devnet (son = a server generated demo key on devnet only; mainnet families use the son's wallet). -> `{ familyId, multisig, vault }`
- `GET /api/family/[id]` -> balances, agents (approved, pending), recent payouts, guard state.
- `POST /api/family/[id]/agents` `{ agentCode }` -> approve agent (devnet demo: server signs as the demo son).
- `POST /api/family/[id]/pause` `{ paused }`.

Agent
- `POST /api/agent/register` `{ bankId, accountNumber, payoutAddress, displayName }` -> `{ code, accountName }`
- `GET /api/agent/[code]` public profile (display name, bank, masked account).
- `GET /api/agent/[code]/feed` -> recent confirmed payments to this agent with explorer links.

Proof
- `POST /api/proof/hack` `{ familyId, attack: "attacker_address" | "over_cap" | "replay" | "unapproved_agent" }` -> sends the attack with the real server key, skipPreflight, returns `{ refused: true, error, txSig, explorerUrl }`.
- `GET /api/proof/drills` -> drill results.
- `GET /api/banks` -> PAJ bank list.
