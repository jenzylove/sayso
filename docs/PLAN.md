# Sayso build plan

Deadline: Sunday Nov 29 2026, hour per the dashboard. Push after every green phase.

## Phases

| # | Phase | Owner | Done when |
|---|---|---|---|
| 0 | Repo, PRD, plan, checklist | main | Pushed to private repo jenzylove/sayso |
| 1 | Spikes: Squads spending limit with destinations on devnet; off ramp timing on mainnet | main | `docs/spikes/*.md` with tx links; a server key spend to a listed address succeeds and to an unlisted address fails |
| 2 | Anchor program `sayso`: guard + `pay` with intent PDA, CPI into Squads signed by the program PDA | main | DONE: 11 tests green against real Squads cloned from devnet; deployed to devnet |
| 3 | Core TypeScript library: Squads setup, transaction builder, PIN hashing, quote math (fee, naira estimate) as pure functions | sonnet agent, main review | Unit tests green; one real devnet payout through the library |
| 4 | Supabase schema and data layer | sonnet agent, main review | Migrations applied; typed client; tests green |
| 5 | Voice: ElevenLabs agent config as code, server tool webhooks, web call widget, Twilio number, outbound arrival call | main (opus) | A real call pays a devnet agent end to end; call transcript and tx stored |
| 6 | Web app: home, `/demo`, `/son`, `/agent/[code]`, `/proof` | opus agent for design, sonnet for wiring, main review | Every button driven in headless browser, dark and light, phone width |
| 7 | Drill suite and proof: POS tricks and theft attempts, expected vs actual | sonnet agent, main review | Drill results on `/proof` with tx links, misses listed |
| 8 | Mainnet: real cash outs at real POS agents via PAJ or Paycrest | main plus owner on site | At least 3 real cash outs with tx and payout references |
| 9 | Release readiness audit, threat model, security review | audit agent, main fixes | Findings fixed or listed in Scope and limits |
| 10 | Owner approval gate, then README, video, submission | main | Owner approves live product |

## Risks and unknowns

| Risk | Status |
|---|---|
| Squads v4 spending limit honours a destinations list and rejects others on devnet | done: docs/spikes/squads-spending-limit.md |
| Squads `spending_limit_use` layout and CPI with a PDA member | done: layout read from a real devnet tx, CPI tested |
| PAJ API key access, and real payout time to Moniepoint or OPay | key works; exact naira orders, name lookup and zero fee proven (docs/spikes/paj-offramp.md); deposit address is new per order, so approved destinations are agent wallets (decision Nov 27); payout time measured in phase 8 |
| Paycrest | not used: same per order address model, and KYB takes 1 to 3 days |
| ElevenLabs server tools latency inside a live call (tool must answer in a few seconds) | needs a spike (phase 5) |
| Twilio number from Nigeria for inbound calls; cost | known: a US Twilio number works for the demo; web call widget is the judge path |
| Voice clone consent | known: clone only the owner's or a consenting volunteer's voice; default designed voice otherwise |
| Mainnet budget (USDC for cash outs, SOL for fees, program deploy cost) | known: owner funds a small wallet |
| Devnet USDC: Squads spending limits need an SPL mint | known: use a devnet test USDC mint we create, labelled as test USDC |

## Delegation

- Main session (chief): program, Squads and key design, spikes, voice tool server, security, reviews, all merges.
- Sonnet agents: Supabase schema, TS library tests, web wiring, drill suite, docs.
- Opus agent: web design and the demo page.
- Every delegated result is read, tested and driven before it lands.

## Decision log

- Nov 27: PAJ creates a new deposit address per order. Approved destinations in the Squads spending limit are therefore each agent's own Sayso wallet (a key created in his browser on registration). Mum's payment lands in his wallet in seconds (final on chain, shown on his page); his page then cashes out to his bank through a PAJ order signed by his own key, with the server paying the fee. Sayso never holds money; a hacked server cannot move an agent's funds.
