<p align="center"><img src="docs/assets/logo.png" alt="Sayso" width="180"></p>

# Sayso

**No card handed over. No PIN said out loud. No screen to read. Mum says the amount on a call, and the cash agent is paid exactly that. The agent cannot change it, and our own server can only pay agents her son approved, inside his limits, once per call.**

<p align="center"><b>🏆 Winner, Dev3pack Global Hackathon 2026 (Solana): 1st place ElevenLabs track · 8th overall · Best in Nigeria</b></p>

[![1st ElevenLabs track](https://img.shields.io/badge/🏆%201st-ElevenLabs%20track-F5B301)](https://hack.dev3pack.xyz)
[![8th overall](https://img.shields.io/badge/🏆%208th-overall-F5B301)](https://hack.dev3pack.xyz)
[![Best in Nigeria](https://img.shields.io/badge/🏆%20Best-Nigeria%20track-F5B301)](https://hack.dev3pack.xyz)
[![Solana mainnet](https://img.shields.io/badge/Solana-mainnet%20%2B%20devnet-14F195?logo=solana&logoColor=white)](https://explorer.solana.com/address/31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a)
[![Squads v4](https://img.shields.io/badge/Squads-v4%20spending%20limits-111114)](https://squads.so)
[![ElevenLabs](https://img.shields.io/badge/ElevenLabs-voice%20agent-111114)](https://elevenlabs.io)
[![PAJ](https://img.shields.io/badge/PAJ-USDC%20to%20naira-111114)](https://paj.cash)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com)

**Demo video (2:56):** https://youtu.be/ArVvzobvteY · **Try it:** https://sayso-ten.vercel.app (devnet, test money, no wallet) · **Real money:** https://sayso-mainnet.vercel.app · **Program:** `31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a` (devnet and mainnet)

![Sayso home page](docs/assets/hero.png)

## The problem

In Nigeria most cash comes from a POS agent: a person with a card machine at a street stand. An older woman hands him her bank card, tells him her PIN, and asks for ₦20,000. He keys ₦25,000 on a screen she cannot see and hands her ₦20,000. The bank alert comes later, if she can read it at all.

- ₦52.26B was lost to fraud by Nigerian financial institutions in 2024, up from ₦17.67B in 2023 (NIBSS 2024 fraud report).
- POS channels were 26.37% of fraud incidents (NIBSS fraud index); POS related fraud rose 95% in Q4 2024 (FITC).
- In November 2025 POS operators told the House of Representatives the ecosystem is at a "critical emergency point".

## What Sayso does

Her son abroad keeps money for her on Solana. At the POS stand she calls Sayso and talks:

> **Mum:** "I want twenty thousand. The code is MUSA."
> **Sayso:** "Twenty thousand naira cash, plus two hundred agent fee, to Musa Ibrahim, Moniepoint. Type your PIN."

She types her PIN on her own keypad. The agent's phone shows **PAID ₦20,000** in seconds, final on Solana, and the naira goes to his bank account by itself. She never hands over a card, never tells anyone her PIN, and never needs to see a screen.

```mermaid
flowchart LR
  S[Son abroad] -- sets rules once --> SQ[Mum's Squads account<br/>USDC on Solana]
  M[Mum on a call] -- says amount + agent code --> V[ElevenLabs voice agent]
  V -- tools --> API[Sayso server]
  M -- keypad PIN --> API
  API -- sayso::pay --> P[Sayso program]
  P -- CPI signed by program PDA --> SQ
  SQ -- only approved agent, under cap, once per call --> A[Agent wallet]
  A -- automatic cash out --> PAJ[PAJ] --> B[Agent's bank, naira]
```

## Why it cannot be cheated

| Rule | Who enforces it |
|---|---|
| Money goes only to agents her son approved | Squads v4 spending limit destinations, on chain |
| At most a set amount per payment and per day | Sayso program (per call) and Squads (per day), on chain |
| A call can pay only once ("network failed, pay again" fails) | Intent account per call id, created by the program; a second pay fails |
| The amount comes only from what mum said | The agent's screen has no amount box; the voice model never decides, code checks the quote and the PIN |
| Our own server cannot steal | The server key is not a Squads member; the only spender is the Sayso program's PDA |

**Try to break it yourself:** on the demo page, five attacks are signed with our real server key. Five attacks are sent to Solana and each is refused on chain, with a link: send to an attacker, take more than the son allows, replay a paid call, pay an unapproved agent, drain the vault.

## Judge fast path (about one minute, no wallet)

1. Open https://sayso-ten.vercel.app/demo
2. Step 1: type a name for mum and a 4 digit PIN, press create. You get a real Squads account on devnet with 100 test USDC and one approved agent, Musa.
3. Step 2: press the green button, allow the microphone, and say "I want ten thousand naira, the code is MUSA". Sayso reads back the agent's name and the amount. Type the PIN on the keypad.
4. Step 3: Musa's screen beside it shows PAID with the Solana link.
5. Step 4: press each "Try it" button and watch Solana refuse every attack.

## What is real and what is not

| Part | Status |
|---|---|
| Sayso program on Solana devnet and mainnet | Live, `31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a` |
| Squads v4 account, spending limit, son approval of new agents | Live on devnet and mainnet |
| Voice call (ElevenLabs agent with server tools, Claude Haiku) | Live in the browser on both sites; a real spoken call paid end to end ([proof](docs/spikes/voice-e2e.md)) |
| Real naira | One mainnet run so far: paid in about 10 s, PAJ order COMPLETED, ₦1,087.80 in an OPay account about 2 minutes after the cash out ([proof](docs/spikes/mainnet-first-cashout.md)) |
| Agent registration with the bank's registered name | Live, through PAJ's account lookup; on mainnet a penny check (a random ₦101 to ₦199 he must type back) proves he controls the account |
| Son's own wallet | Live on mainnet: approve a new agent or pause payments, signed in Phantom or Solflare and checked by the server before sending |
| Automatic cash out to the agent's bank | Live on mainnet, signed by the agent's own key in his browser |
| Phone number or short code | Next: the same ElevenLabs agent on a phone line. Today mum calls from the link her son sends her |
| Yoruba, Hausa and Pidgin, the son's own voice, a "money arrived" call back | Next, on the same agent and tools |

## Proof

- [Squads spending limit spike](docs/spikes/squads-spending-limit.md): server limited to approved agents and a daily cap, 8 of 8 as expected.
- [Devnet end to end](docs/spikes/devnet-e2e.md): pay, replay refused, theft refused on chain, second agent approved and paid.
- [PAJ off ramp spike](docs/spikes/paj-offramp.md): exact naira orders, name lookup, why agents get their own wallet.
- [Real spoken call](docs/spikes/voice-e2e.md): ElevenLabs transcript, tool calls, payment.
- [First real naira on mainnet](docs/spikes/mainnet-first-cashout.md): every transaction linked.
- [Threat model and security review](docs/SECURITY.md): what is enforced where, every finding fixed or accepted.
- Live refusals and drills: https://sayso-ten.vercel.app/proof

## Track by track

| Track | What it does in Sayso | Where |
|---|---|---|
| Best App Overall on Solana | Custom Anchor program that is the only Squads spender; intent per call; real mainnet naira | `program/`, `web/lib/solana/` |
| Best Agentic App on Solana | A voice agent with real tools that moves money on Solana, held inside on chain limits it cannot break; the model never decides | `web/lib/server/tools.ts`, `web/scripts/elevenlabs-agent.ts` |
| ElevenLabs | Conversational agent with server tools, WebRTC call in the browser, Nigerian voice; the agent is configured as code | `web/scripts/elevenlabs-agent.ts`, `web/components/demo/CallPhone.tsx` |
| Supabase | Families, agents, calls, payouts, drills and events; row level security on every table; atomic wrong PIN counter | `web/supabase/migrations/`, `web/lib/db/` |

## Why only on Solana

The rules that protect her live in her own account, where neither Sayso nor the agent can bend them, and a payment is final in seconds for a fraction of a cent, so the agent can trust PAID while she is still standing at his stand.

## How it is built

- `program/` Anchor 1.2 program `sayso`: `init_guard`, `update_guard`, `pay`, `close_intent`, plus its own daily total against the son's cap. 14 tests run against the real Squads v4 program cloned from devnet (`program/tests/sayso.test.ts`).
- `web/` Next.js 15 app and API: voice tools, keypad PIN (scrypt, three wrong tries lock), quote at PAJ's live rate, pay, agent registration, automatic cash out, rate limits on everything that spends money. 39 unit tests (`npm test`).
- `web/supabase/migrations/` Postgres schema with row level security.
- `docs/` PRD, plan, spec, spikes and build log.

Run locally: `cd web && npm install && npm run dev` with the keys listed in `docs/SPEC.md` in `web/.env.local`. Program tests: see `program/` (solana test validator with Squads cloned from devnet).

## Built during the hackathon

Everything in this repository was built during the Dev3pack Global Hackathon, November 27 to 29 2026. Nothing existed before; see [docs/BUILD_LOG.md](docs/BUILD_LOG.md) for each step.

## Scope and limits

- Sayso cannot stop an agent who hands over less cash than he was paid. The call tells her the exact amount to count, it happens in her hand, and the payment is on record for her son.
- Someone who learns her PIN can spend at most the daily limit, and only at agents her son approved.
- Agents register once to be paid (about two minutes). In return a Sayso payment cannot be a fake alert or be reversed.
- Her money comes from her son as USDC on Solana; this fits families with someone sending money home.
- PAJ pays naira on whole cents of USDC, so a few kobo of each payment stay in the agent's wallet until his next cash out, and the rate can move slightly between quote and cash out.
- Today the call runs in the browser; a phone number is next.

## License

MIT
