# Sayso PRD

**One liner:** At a POS, mum calls a number and says the amount, the agent gets exactly that, and nobody else can type it.

Hackathon: Dev3pack Global Hackathon (Solana university hackathon), build Nov 27 to 29 2026, submit Sunday Nov 29 2026 (exact hour shown in the participant dashboard).

## 1. Problem

An older woman asks a POS agent for 20,000 naira. He keys 25,000 into the terminal, hands her 20,000, and she never sees the screen. Her son abroad sends money every month and has no idea how much of it reaches her.

Evidence:
- Nigerian financial institutions lost ₦52.26B to fraud in 2024, up from ₦17.67B in 2023 (NIBSS 2024 fraud report, via Nairametrics, Feb 26 2025).
- POS related fraud rose 95% in Q4 2024 (FITC); POS channels were 26.37% of fraud incidents (NIBSS fraud index).
- In November 2025 the POS operators' association told the House of Representatives that the POS ecosystem is at a "critical emergency point" (AllAfrica, Nov 25 2025).
- IPA's 2024 Nigeria report on consumer protection in digital financial services names agent overcharging and older users as more exposed.
- Americans over 60 lost $2.84B to crypto scams in 2024 across 33,369 complaints, the most of any age group (FBI IC3 2024).

Agent cash networks work the same way in Kenya, Ghana, India, the Philippines and Brazil. We prove it in Nigeria.

## 2. Users and the front door

- **Mum:** any phone, even a basic one. She dials the Sayso number (or taps the web call button in the demo) and talks.
- **Son (the sender):** a web app. He tops up USDC on Solana, approves new POS agents once, sees every cash out.
- **POS agent:** a web page with his Sayso code and QR. It shows "paid, confirmed" with the exact amount before he hands over cash. He needs nothing else; naira lands in his normal bank account.

First ten seconds for a visitor: the home page plays a 10 second call ("20,000 plus 200 fee to Musa Ibrahim, Moniepoint. Press your PIN.") and offers two buttons: **Call as mum** and **Try to steal her money**.

## 3. How it works

1. **Mum's money** is USDC in a Squads v4 smart account on Solana. Her son is the owner. The only spending limit member is a **PDA of the Sayso program**: it can spend at most a daily cap, only to the destinations the son approved (the POS agents' bank payout addresses). The phone server's key holds no Squads power at all; it can only ask the Sayso program to pay, and the son can pause it or swap it.
2. **Top up:** the son sends USDC to mum's vault. Sayso calls mum (outbound ElevenLabs call) and tells her in her son's voice: "Mama, I sent you 50 dollars. That's about 78,000 naira."
3. **At the POS:** mum calls Sayso. The ElevenLabs voice agent asks how much cash and the agent's code. A server tool looks up the agent: real registered bank name, bank, fee. The agent speaks the full quote in her son's voice and asks for her keypad PIN.
4. **Payment:** on the right PIN, the server calls `sayso::pay` once:
   - It creates a payment intent account keyed to this call (amount, destination, naira cash and fee). If that account already exists, the whole transaction fails, so a call can never pay twice.
   - It checks the per call maximum and that payments are not paused, then signs a CPI into Squads `spending_limit_use` with its PDA, which moves exactly that USDC from mum's vault to the agent's payout address. Squads enforces the daily cap and the approved list.
   - The Squads memo and a `Paid` event carry the intent address and the naira amounts, so the agent screen can find the payment.
5. **Agent screen:** the agent's approved payout address is his own Sayso wallet, created in his browser when he registers. The screen sees the payment land in his wallet within seconds and shows "paid, confirmed, ₦20,000" with the Solana link; the money is his and final before he hands over cash. His page then cashes out to his bank with a PAJ order for the exact naira, signed by his own key (the server pays the network fee). On mainnet naira lands in his bank account.
6. **New agent:** an agent not yet approved is a Squads proposal the son approves once from his phone. Until then the call says "I have sent this new agent to your son to check."
7. **Ask anytime (Loop 2):** mum can call and ask "Did my son's money come?" or "How much do I have?". The son gets a call or SMS for anything unusual (new agent, cap reached, wrong PIN three times).

The voice model never decides anything. Code checks the PIN, the cap, the agent list and the intent; Solana enforces the cap and destinations; the son approves new agents.

## 4. Full scope (one build)

- Anchor program `sayso` (devnet `31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a`, mainnet if budget allows): `init_guard`, `update_guard`, `pay` (intent PDA per call, per call maximum, pause, CPI into Squads signed by the program's PDA).
- Squads v4 setup scripts: create mum's smart account, son as owner, spending limit for the server key with daily cap and destinations, add agent as a proposal.
- Voice: ElevenLabs agent with server tools (`lookup_agent`, `quote`, `verify_pin_and_pay`, `balance`, `recent_activity`), son's voice (cloned with consent, or a designed default), Yoruba, Hausa, Igbo and English; inbound phone number (Twilio) plus the web call widget; outbound arrival call.
- Backend (TypeScript): tool webhooks, transaction builder, PIN check (hashed), call ledger, payout watcher.
- Off ramp: PAJ bank account addresses (primary, mainnet), Paycrest orders (backup, mainnet). Devnet runs pay devnet agent addresses and say plainly that no naira moves.
- Supabase: agents registry, calls, intents, payouts, events.
- Web: home, `/demo` (call as mum, play the agent, hack the server), `/son`, `/agent/[code]`, `/proof`.
- Proof: drill suite of known POS tricks and theft attempts, expected vs actual; real mainnet cash outs at real POS agents with tx and payout reference.

## 5. Judging criteria and where each is met

| Criterion | How Sayso meets it |
|---|---|
| Product clarity | One sentence, one moment (the POS), one rule (only what mum said, only to agents her son approved) |
| Real world impact | POS fraud numbers above; works on any phone; real naira cash outs filmed |
| Demo quality | Call as mum, cheat as the agent, hack the server: each ends on a real Solana transaction |
| Deployment | Live web app, live phone number, program on devnet (mainnet if budget allows), real mainnet cash outs |
| Repo quality | Program tests, invariant tests on the money rules, drill suite, threat model, build log |
| Solana/SDK depth | Squads v4 spending limits with destinations, custom Anchor program that is the only Squads spending limit member and signs a Squads CPI with its PDA, memo and reference, devnet plus mainnet |
| Founder market fit | Builder lives in Nigeria, uses POS agents, sends and receives USDC |

Sponsor tracks: ElevenLabs (voice agent, phone, cloned voice, African languages), Solana Mobile (only if an Android build is shipped; not planned unless time allows), Nigeria local track.

## 6. Claims and proof

| Claim | Proof |
|---|---|
| The phone server cannot steal mum's money | "Hack the server" sends to an attacker address and above the cap with the real server key; both fail on chain; explorer links on `/proof` |
| A call can never pay twice | Replaying a call's transaction fails because the intent account exists; test plus live demo |
| The agent never types the amount | The amount comes only from mum's speech, confirmed by PIN; agent page has no amount input |
| New agents need the son once | Payment to an unlisted agent fails on chain; after the son's approval it succeeds |
| Amount spoken = naira credited = cash received | Mainnet cash outs at real POS agents, each with tx link and PAJ or Paycrest payout reference; misses published |
| Seconds from PIN to agent alert | Measured on each real cash out, published as measured |

## 7. What it does not do

- It does not stop an agent who hands over less cash than he was paid; the call tells mum the exact amount to count.
- It does not cover cash a scammer persuades her to put into a crypto ATM.
- Losses from someone who learns her PIN are limited to the daily cap and to agents her son approved.
- Devnet runs move no naira. Only the mainnet cash outs on `/proof` are real naira.
- Sayso does not hold anyone's money: funds sit in mum's Squads account; the off ramp pays the agent.

## 8. Sponsor and submission checklist

Moves to `docs/SUBMISSION_CHECKLIST.md`, ticked only from the live app.
- Ships on Solana with a contract (program) address (mainnet or devnet).
- Open source repository (public at submission).
- Live link.
- Demo video under 3 minutes (strict).
- README states what was built before vs during the hackathon (all built during).
- Submission form: name, one liner, category, contract address, hub, description, images, demo video, repo, live link, team.
- ElevenLabs track: real use of ElevenLabs products (exact requirements to read on the dashboard once accepted).
- Nigeria local track: requirements to read on the dashboard.
