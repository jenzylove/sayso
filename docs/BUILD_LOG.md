# Build log

| Date (UTC) | Commit | What now works |
|---|---|---|
| 2026-11-27 | first | Repo, PRD, plan, checklist |
| 2026-11-27 | 4ecadcb | Squads spike on devnet: server limited to approved agents and a daily cap, 8 of 8 as expected |
| 2026-11-27 | program | `sayso` program: only Squads spending limit member is its PDA; one pay per call; per call max; pause; 11 tests green on a validator with real Squads; deployed to devnet `31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a` |
| 2026-11-27 | web lib | Web app scaffold, chain library (setup, approve agent, pay, refused attempts land on chain), core math and PIN, Supabase schema and data layer; 39 tests green, build green; real devnet run: pay, replay refused, theft refused on chain, second agent approved and paid (docs/spikes/devnet-e2e.md) |
