# Proof: first real naira, end to end on Solana mainnet

Date: Nov 28 2026. Site https://sayso-mainnet.vercel.app. Program `31xNBgzUhVJJsYCBTER1zXz1QvwKJNqui3PTeCnsSk5a` on mainnet.

| Step | Result |
|---|---|
| Mum's account | Squads smart account, son owner, Sayso program PDA as the only spender, 12 USDC per payment, 20 USDC a day ([create](https://explorer.solana.com/tx/5LX7kRwsAty9smiijg7nWAqwZxv4bGfRrKvXFpgMqdYCda355m5Kc11PqNvjgfBA9tdFd4v9G3NqGKHizVHk7uaX)) |
| Agent | Test agent JENN43, registered through the live `/agent` route; PAJ returned the bank account's registered name |
| Quote | ₦1,000 cash + ₦100 fee = ₦1,100 at PAJ's live rate ₦1,431.80 per USD, 0.768264 USDC |
| PIN | Keypad PIN accepted |
| Pay | `sayso::pay` through Squads, about 10 s from quote to confirmed ([tx](https://explorer.solana.com/tx/4Qjbx4x1spHwELJkC4VpjMW4pWLeyKs8fBbMGoiJYxcpoWBDpdywmWxQJrH6F9cGYYVWeCVBDfxC7XPnPmZ8AmPB)) |
| Cash out | Agent wallet's whole balance (0.76 USDC) to a PAJ order, signed by the agent key, fee paid by the server, 9.6 s ([tx](https://explorer.solana.com/tx/4sec59var8rGYgcpKowfbVK59BDWKbmUHL58cAM5HAL2dUyQcfzWywM3P9zNz9QXebKW2pCnwqn4dkvTM8BSuNZg)) |
| Naira | PAJ order `6b0ac1fb615f076db6cb2c16` status COMPLETED, ₦1,087.80 to the agent's OPay account; bank alert received about 13:00 Lagos, about 2 minutes after the cash out was sent at 12:58:43 (reported by the account owner) |

Run through the HTTP tools (no voice) to save voice credits; the voice path is proven separately in `voice-e2e.md`.

Note on the ₦12.20 gap: PAJ pays naira on whole cents of USDC, so the cash out sent 0.76 of the 0.768264 USDC received. The 0.008264 USDC (about ₦11.80) stays in the agent's wallet and goes out with his next cash out; the remaining ₦0.40 is the rate moving between quote and cash out.
