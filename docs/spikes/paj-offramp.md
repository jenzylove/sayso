# Spike: PAJ off ramp from Solana USDC to a Nigerian bank account

Date: Nov 27 2026. PAJ production API (`https://api.paj.cash`), SDK `paj_ramp` 1.5.4. Staging rejects our business key, so this ran on production with unpaid orders (no money moved).

## Questions

1. Can PAJ read the registered name of a bank account (what mum hears)?
2. Can an order be priced in exact naira?
3. Is the Solana deposit address the same for the same bank account across orders (so the son could approve it once on chain)?

## Results

| # | Question | Result |
|---|---|---|
| 1 | Name lookup | Yes. `resolveBankAccount` on an OPay account returned the full registered name |
| 2 | Exact naira | Yes. `fiatAmount: 1000` returned `amount 0.69 USDC`, rate 1442.98 NGN per USD, `fee 0` |
| 3 | Same address | **No.** Two orders to the same account returned two different deposit addresses (second: `4iSp6ci7avi2mPGxJ6TaQ4e2QhrPQrXeU6jCGotKZs1Y`) |

Also found: PAJ lists Solana USDC as `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`; our spec had a wrong mainnet mint, now fixed. Live offramp rate is public at `GET /pub/rate`.

## Verdict

PAJ works for exact naira payouts with a real name check. A PAJ deposit address cannot be an approved destination in the Squads spending limit, because every order gets a new one. The approved destination must be something stable that belongs to the agent; see the plan change in BUILD_LOG.
