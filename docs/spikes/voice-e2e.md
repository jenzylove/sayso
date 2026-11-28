# Proof: a real spoken call pays end to end

Date: Nov 28 2026. Live site https://sayso-ten.vercel.app, Solana devnet. Script: [`web/scripts/voice-e2e.mjs`](../../web/scripts/voice-e2e.mjs).

## What ran

Headless Chrome opened `/demo`, created mum's account (Squads smart account, guard, spending limit, test USDC), and started a real ElevenLabs WebRTC call. The microphone was a WAV file of mum's voice (generated with ElevenLabs text to speech): "I want twenty thousand naira cash. The agent code is M U S A." The script typed the PIN on the on screen keypad, which posts to `/api/call/[id]/pin`; the PIN never goes through the voice model.

## Transcript (ElevenLabs conversation `conv_5001m8gywsd4f95bvz0407d8sfgk`, 94 s)

The fake microphone loops its file, so mum's lines arrived out of order. That made it a useful test:

- Mum's first audio said "I have typed my PIN" before any amount. The agent did not call `pay`; it asked again for the amount.
- After "I want 20,000 naira cash. The agent code is MUSA", the agent called `lookup_agent {"agent_code":"MUSA"}`, then `quote {"agent_code":"MUSA","cash_naira":20000}`, and read back the name, bank and total.
- PIN accepted on the keypad, then the agent called `pay {}`.
- Agent: "The payment is done, Mama. MUSA IBRAHIM has received twenty thousand two hundred naira. Please count exactly twenty thousand naira in cash before you leave."

## Result

Payout confirmed on Solana devnet: [2ajsu28a…](https://explorer.solana.com/tx/2ajsu28aLmJPRGcJnMA6VQFqNiNgFKS3QmULqH6WPZoXpJygtUjNCuVHenMubTEEzPNDeztgje5x1ekd5twQZ8cj?cluster=devnet). Quote and payout stored in Supabase against the call id.
