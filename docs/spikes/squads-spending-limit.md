# Spike: Squads v4 spending limit as the phone server's only power

Date: Nov 27 2026. Network: Solana devnet. Squads v4 program `SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf`, SDK `@sqds/multisig` 2.1.4.
Script: [`spikes/squads/spike.ts`](../../spikes/squads/spike.ts).

## Question

Can the Sayso server key move mum's USDC only to agents her son approved, only up to a daily cap, and do nothing else?

## Setup

- Test USDC mint (devnet, 6 decimals): `3n6hMfwohN6gxSXVUoF4AWuwPet759tu1PWYKbF7hcVM`
- Mum's smart account `64pZYMzKM6xQGVaUqhH1jAd9dbhaNWvN2irW26FuS16k`, vault `J6Gthg1UfTmaX4JAvVHTXDebdMNpQaPTeg32rmUY88Wc`. Son is the only member, threshold 1, no config authority. [create tx](https://explorer.solana.com/tx/5mEwWN2tTy4zKneaSeNE1jhYkpFzfbpmwoZS87Nu8BPFGg9jQsoPVgAMzDgsthMUq6fvDuc1eGRxMpr1V3gCVis5?cluster=devnet)
- Spending limit `19ew61J8WPR3RAv6gfqhHUBkQnEzcHEzr2H2YDDtWzM`: members = [server], destinations = [agent A], 30 test USDC per day, added by the son through a config proposal. [tx](https://explorer.solana.com/tx/4UnMDxW5H6pjT21htuWTwq5NeLxirDWRPxjz7tBKs3LqW8WRddRsBvX1jVJVVbw2FHie7qmLTqsBTkECcg9gQGxm?cluster=devnet)
- Vault funded with 100 test USDC.

## Results

| # | Attempt | Expected | Actual |
|---|---|---|---|
| 1 | Server pays agent A 20, with a memo in the same tx | pays | paid [tx](https://explorer.solana.com/tx/4axQPWUbWBrYquTL3PbhXM3LaF4j5JRaUVVYPAvwaDcw6khxa5XbPCpkWeuC9DxSqGfr9BBc6EWtH5bdb7GSHqi7?cluster=devnet) |
| 2 | Server pays agent B (not approved) 1 | refused | `InvalidDestination` (6025) |
| 3 | Server pays the attacker 1 | refused | `InvalidDestination` (6025) |
| 4 | Server pays agent A 15 more (35 > 30 cap) | refused | `SpendingLimitExceeded` (6026) |
| 5 | Attacker key uses the spending limit | refused | `Unauthorized` (6004) |
| 6 | Server proposes adding itself as a member | refused | `NotAMember` (6005) |
| 7 | Server proposes a vault tx draining to the attacker | refused | `NotAMember` (6005) |
| 8 | Server pays agent A 10 (total 30, at cap) | pays | paid [tx](https://explorer.solana.com/tx/2oYuB4sCKnwtX2NG4B1N2EQkPnVNj9qg8gMpGBAEDhReUCq1wYGVhyDX46SM2Hb4nrFCQmav8QXQhZcUTpsQw4fV?cluster=devnet) |

Final balances: vault 70, agent A 30, agent B 0, attacker 0.

## Verdict

Holds. The destination list is checked against the destination wallet (its token account is derived), the cap is per period, and a spending limit member has no other power over the account. `spending_limit_use` composes with other instructions (memo) in one transaction, which the `record_payout` intent design needs.

## Notes for the build

- Refusals 2 to 7 were caught at preflight, so they have no explorer link. The `/proof` page sends theft attempts with `skipPreflight` so each refusal lands on chain as a failed transaction with a link.
- Adding a new agent = a config proposal that removes and re adds the spending limit with the new destination list (Squads has no "edit destinations" action). Spend so far in the period resets with a new limit, so the build keeps a small cap and records the swap.
- Devnet RPC faucet is closed (410). Devnet SOL comes from faucet.solana.com.
