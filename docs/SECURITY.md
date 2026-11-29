# Sayso threat model and security review

Reviewed Nov 28 2026 against the code in this repository and the live deployments. Each finding is either fixed (with how it was tested) or accepted and stated plainly.

## What we protect

1. Mum's money: USDC in her Squads v4 smart account (vault).
2. The rule that only the amount she said reaches an agent her son approved, once per call.
3. The agent's payout: USDC in his own wallet until it is cashed out to his bank.
4. Secrets: the phone server key, Supabase secret key, ElevenLabs key, PAJ keys, the tool secret.

## Who might attack

| Actor | What they want |
|---|---|
| A dishonest POS agent | Take more than she asked for, or get paid twice |
| Someone who stole the server key, or a fully compromised server | Drain her account |
| A stranger on the internet | Spend our devnet funds, our voice credits, or our PAJ quota; read other people's data |
| Someone who learned her PIN | Spend her money |
| A fake agent | Get approved under a real agent's name |

## Controls, and where they live

| Control | Enforced by | Tested |
|---|---|---|
| Only the Sayso program's PDA can spend from her vault | Squads v4 spending limit (members = program PDA) | `program/tests`, live "drain the vault" attack refused with `NotAMember` |
| Only son approved destinations | Squads spending limit destinations | live attacks "attacker address" and "unapproved agent" refused with `InvalidDestination` |
| Daily cap | Squads spending limit period | `program/tests` (`SpendingLimitExceeded`) |
| Per payment maximum, pause | `sayso` program guard (`AboveMaxPerCall`, `Paused`) | `program/tests`, live "over limit" attack |
| One payment per call | `sayso` program creates an intent account per call id; a second pay fails | `program/tests`, live "replay" attack refused |
| Only the named server key can ask the program to pay | `has_one = server` on the guard | `program/tests` (`NotGuardServer`) |
| Only a voting member of her smart account can create its guard | `init_guard` reads the Squads member list | `program/tests` (`NotSmartAccountOwner`) |
| The amount comes only from mum | Agent screen has no amount input; the voice model only calls tools; the server pays the stored quote; a new quote clears any earlier PIN | `web/scripts/voice-e2e.mjs` (agent refused to pay before an amount) |
| PIN never goes through the voice model | Keypad posts to `/api/call/[id]/pin`; scrypt hash; 3 wrong tries lock payments (atomic counter in Postgres) | `web/lib/db/repo.test.ts`, live run |
| Tool endpoints only callable by our ElevenLabs agent | `x-sayso-tool-secret` header, constant time compare | local test: missing or wrong secret returns 401 |
| Database closed to the public | Row level security on every table with no policies; secret key used only on the server (`server-only`) | `web/supabase/migrations/0001_init.sql` |
| No secrets in the repository | `.gitignore`; full history scanned before going public | scan on Nov 28: no key values in any commit |

## Findings

| # | Finding | Severity | Status |
|---|---|---|---|
| 1 | Demo family creation, calls, attacks and agent registration could be called in a loop to drain the devnet funding wallet and voice credits | Medium | **Fixed.** Per caller and global hourly limits backed by Postgres; demo funder refuses below 0.15 SOL. Tested: the 9th call start from one caller is refused |
| 2 | Cash out "prepare" had no rate limit, so anyone could create PAJ orders under our business account | Medium | **Fixed.** Rate limited per caller and overall. Orders alone move no money; the transfer needs the agent's own signature |
| 3 | Unexpected server errors returned raw database or provider text to the browser | Low | **Fixed.** Callers see our own messages only; details go to server logs |
| 4 | Tool secret compared with a plain string compare | Low | **Fixed.** Constant time compare of hashes |
| 5 | Malformed call ids reached the database | Low | **Fixed.** Call ids are validated before any lookup |
| 6 | The agent's page sent the signed cash out as `transaction` while the server read `tx` | Bug | **Fixed** on Nov 28; the server accepts both. Mainnet cash out then completed through PAJ |
| 7 | A server holding the key can still pay approved agents up to the limits with made up call ids | Design trade off | Closing it needs mum to sign each payment with a key on her own device, and Sayso exists for people with no app and maybe no smartphone. So the server is trusted only inside hard limits Solana enforces: approved agents only, a per payment maximum, a daily cap, every payment public on chain, and the son can pause or swap the server key at any time |
| 8 | Bank name lookup proved the bank account, not who controls it. Someone could register a real agent's bank account with their own wallet | Medium | **Fixed on mainnet.** Penny check: Sayso sends a random ₦101 to ₦199 to the account through PAJ and the agent must type the exact amount (three tries, only a hash stored). Until then his code cannot be quoted, paid or approved. Tested on mainnet Nov 29: a new agent was inactive, a wrong amount was refused, the right amount (₦155) activated it. Devnet has no naira, so demo agents skip it and the page says so |
| 9 | Mum's call link and the son's page used the same family id, so anyone mum shared her link with could read the balance, approve agents, pause or run attacks | Medium | **Fixed.** Two separate secret tokens, stored only as SHA-256 hashes: a call token that can only start a call, and a son token for reading, approving, pausing and the demo attacks. The son's link carries his token after `#`. Tested: no token or the call token on son routes is refused (`son_only`); calls need the call token (`bad_link` otherwise); the demo page still works end to end |
| 10 | Demo families keep the demo son's key on the server; on mainnet the son used a script | **Fixed for mainnet** | The son's page builds the approve and pause transactions, his own wallet (Phantom or Solflare) signs them, and the server checks program, data and accounts before sending. A tampered transaction is refused. Tested on mainnet Nov 29: pause, unpause and approving a new agent, each signed by the son's key. Demo families keep a devnet only demo son key (database constraint refuses it on mainnet) so visitors need no wallet |
| 11 | Each paid call leaves an intent account whose rent the server pays (about 0.0019 SOL) | **Fixed** | New `close_intent`: after 30 days the server closes the receipt and gets the rent back (`web/scripts/close-receipts.ts`). Only the guard's server key can close, never before 30 days; the database keeps every call. Tested: too early is refused, another key is refused, the server gets the rent back. Live on devnet Nov 29 and on mainnet Nov 30 ([upgrade tx](https://explorer.solana.com/tx/5n2EN6FkNSbgvDPTMLr4mrUYtpHZyHW6oyWeKfaXwPgFEN1ChG3UnAcKxo6U6xtvmdFoub4eZFBfT9YuzwFF2jdm)) |
| 12 | Approving a new agent replaces the Squads spending limit, which restarts that day's spend counter | **Fixed** | The Sayso program now keeps its own total for the day (a `daily` account per smart account) and checks it against the cap in the son's spending limit on every payment. Replacing the limit no longer resets it. Tested: after the son approves a new agent, Squads' fresh limit would allow more, and Sayso refuses (`AboveDailyTotal`). Live on devnet Nov 29 and on mainnet Nov 30 ([upgrade tx](https://explorer.solana.com/tx/5n2EN6FkNSbgvDPTMLr4mrUYtpHZyHW6oyWeKfaXwPgFEN1ChG3UnAcKxo6U6xtvmdFoub4eZFBfT9YuzwFF2jdm)) |
| 13 | In the first mainnet run the agent's bank got ₦12.20 less than the quote | Explained, nothing lost | PAJ pays naira on whole cents of USDC (tested: an order for 0.768264 USDC is paid on 0.76). The agent cashes out whole cents, so 0.008 USDC (about ₦11.80) stays in his own wallet and goes out with his next cash out. The other ₦0.40 is the rate moving in the minute between quote and cash out |
| 14 | The agent can hand over less cash than he was paid | Accepted by design | The call tells her the exact amount to count, and the payment is on record |

## Not reviewed

No external audit. The Anchor program is small (three instructions) and relies on Squads v4 for the cap and destination checks, which Squads has had audited; our own program has not been.
