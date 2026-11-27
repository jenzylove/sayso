# Spike: does the chain library work end to end on real devnet?

## Question

Can the TypeScript chain library in `web/lib/solana` do the whole Sayso money flow against the deployed program on devnet, with no mocks: set up a family account, pay an approved agent once, refuse a replay, refuse an unapproved agent on chain, then approve a second agent and pay them?

## What ran

`npx tsx scripts/devnet-e2e.ts` (from `web/`), on devnet RPC `https://api.devnet.solana.com`, against program `31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a`. Keys for son, server, agents and attacker were generated and saved outside the repo. The payer funded the son (0.15 SOL) and the server (0.06 SOL). The whole run cost the payer about 0.013 SOL after that funding.

Steps and results:

1. Created a test USDC mint (6 decimals), a Squads smart account with the son as the only voting member, the vault token account and the sayso guard, then a spending limit (30 test USDC a day, member is the sayso PDA, destination agent A only). Guard read back from chain names the son as owner and the server key. PASS.
2. Quote of 20,000 naira cash plus 200 fee at 1,500 naira per USDC gave 13.466667 USDC. Paid agent A that exact amount. The agent received exactly 13,466,667 base units, the intent account holds naira cash, fee and destination, `findPaymentByIntent` returns the paying transaction, `recentPayouts` lists it. PASS.
3. Replayed the same call id. Refused with `AlreadyPaid` (intent account already in use). PASS.
4. "Hack the server": `payUnchecked` to an address the son never approved, sent with no preflight. It landed on chain as a failed transaction and the error name read from the confirmed transaction's logs is `InvalidDestination`. The attacker received nothing. PASS.
5. Agent B was refused the same way before approval. Then `approveAgents` swapped the spending limit in one config transaction and agent B was paid 5 test USDC. Vault balance adds up. PASS.

## Explorer links (run of Nov 27 2026)

- Test USDC mint: https://explorer.solana.com/address/Acnu2aco5VC5s4HJLuxbbZ9ASgH5dU6p1dDrDcJ7mWRX?cluster=devnet
- Smart account: https://explorer.solana.com/address/BdwSLsZDFpqacd9UJdvqNfKkZYWKdoD6gzDk8kabioXE?cluster=devnet
- Setup tx 1 (account, vault token account, guard): https://explorer.solana.com/tx/3DdcPP97d3JFycpMaKNbCsgZVDfWTM134A5naA5oSP8TCV1uhcrKAGbZBpvq8Evj9Yd1wi6nxreZCqiE2oQC8ckw?cluster=devnet
- Setup tx 2 (spending limit): https://explorer.solana.com/tx/5NF63ACybcJdCvVdipLiPTzZ3QRefq5Mcz8JsfbUaGCyjGwvPpfNWPyJcuXgUXDNcoHSRZeb3Die1pEnWum2RRSi?cluster=devnet
- Pay agent A (13.466667 USDC): https://explorer.solana.com/tx/8PEWfpgQs5yBWGCkCULZUUEZxuYU7hu2rddzLrDnXPckhKhyGN2meMUMkg5AQcJWcaxyMtyJYhPEXbKXxeWQRLJ?cluster=devnet
- Refused attempt, InvalidDestination, on chain: https://explorer.solana.com/tx/38Q6iUqKGTFvQ6dth39mmM1yM1tTAcn8QRowyfe2H1P3odWUGEqo9AnMyyYPHSy5daei194yLcveWGg6FAQdspWn?cluster=devnet
- Approve agent B (config transaction): https://explorer.solana.com/tx/3rzeoQggjHzWYQNr9yetDbakBCvPMKaY4SaGUngHuNacyVWntxBWpBVXCmhXywKWkvsJZTopoBPkqxN29RdMcKB2?cluster=devnet
- Pay agent B (5 USDC): https://explorer.solana.com/tx/5BFCJNeDShu61bJAgJ2iTHfiTgjsxPyhJyFxG5K4v74FitRbCqBTdMHQmVhGWfZAgi4PYPDmEB6H2TpSz5N4uxdr?cluster=devnet

## Findings worth keeping

- Squads fails with `UnbalancedInstruction` if one config transaction lists `RemoveSpendingLimit` before `AddSpendingLimit`. Listing the add first, then the remove (remaining accounts in the same order), works in one transaction. `approveAgents` does it that way. Found by simulating both orders on devnet.
- With web3.js 1.99 and a failed transaction sent without preflight, `confirmTransaction` threw the raw instruction error. The pay code polls signature status instead, so a refused attempt comes back as a value with the signature and error name.
- Setup needs two transactions (account, token account and guard together; then the spending limit config transaction).

## Verdict

Works. Every money rule the product claims was exercised against the real deployed program and the real Squads program on devnet, and each refusal is a real on chain transaction or a real simulation failure with the program's own error name.
