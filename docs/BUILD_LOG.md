# Build log

| Date (UTC) | Commit | What now works |
|---|---|---|
| 2026-11-27 | first | Repo, PRD, plan, checklist |
| 2026-11-27 | 4ecadcb | Squads spike on devnet: server limited to approved agents and a daily cap, 8 of 8 as expected |
| 2026-11-27 | program | `sayso` program: only Squads spending limit member is its PDA; one pay per call; per call max; pause; 11 tests green on a validator with real Squads; deployed to devnet `31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a` |
| 2026-11-27 | web lib | Web app scaffold, chain library (setup, approve agent, pay, refused attempts land on chain), core math and PIN, Supabase schema and data layer; 39 tests green, build green; real devnet run: pay, replay refused, theft refused on chain, second agent approved and paid (docs/spikes/devnet-e2e.md) |
| 2026-11-27 | voice | Supabase live (7 tables, RLS on); ElevenLabs agent created as code (Nigerian voice, Claude Haiku, 4 server tools); full call over HTTP passes on the live site: lookup, quote at live PAJ rate, keypad PIN, pay once, replay refused, 5 theft attempts refused on chain |
| 2026-11-27 | mainnet | Web pages live (landing, demo, son, agent, proof); sayso program deployed to Solana mainnet at the same id `31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a` (same build as devnet, sha256 0835cbab...), [deploy tx](https://explorer.solana.com/tx/29TVEREwVxdLZDnkjTkCfrYucW1ve2X6417io5DaL6AcDYwzffF92kXFy6cowdfEYLPg42z1zd5HY218VW8AcgJG); upgradeable by the deploy key |
| 2026-11-28 | voice e2e | A real spoken ElevenLabs call paid on Solana devnet end to end (docs/spikes/voice-e2e.md); agent refused to pay before an amount and paid only after the keypad PIN |
| 2026-11-28 | mainnet setup | Mainnet site sayso-mainnet.vercel.app with its own server key and voice agent; mum's mainnet Squads account created ([tx](https://explorer.solana.com/tx/5LX7kRwsAty9smiijg7nWAqwZxv4bGfRrKvXFpgMqdYCda355m5Kc11PqNvjgfBA9tdFd4v9G3NqGKHizVHk7uaX)); automatic agent cash out |
| 2026-11-28 | first naira | First real mainnet run: quote at live PAJ rate, PIN, pay in ~10 s, automatic cash out, PAJ COMPLETED ₦1,087.80 to OPay (docs/spikes/mainnet-first-cashout.md) |
| 2026-11-29 | after the win | Program upgrade: Sayso keeps its own daily total against the son's cap (approving a new agent no longer resets the day) and `close_intent` returns receipt rent after 30 days; 14 program tests green with real Squads; upgraded on devnet, live demo end to end and all 5 attacks refused on the new program. Mainnet site: /demo goes to the devnet demo, honest proof wording; new pay transaction simulated OK against the mainnet program |
