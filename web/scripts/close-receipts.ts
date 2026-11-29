// Closes paid call receipts (intent accounts) older than 30 days and returns their rent to the server key.
// The database keeps every call record, so a closed receipt loses no history.
// Usage: npx tsx scripts/close-receipts.ts devnet|mainnet [--keyfile path.json] [--send]
// Without --send it only lists what it would close. The key defaults to SAYSO_SERVER_KEY in ../.env.
import * as fs from "fs";
import { createHash } from "crypto";
import bs58 from "bs58";
import { Connection, Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { SAYSO_PROGRAM_ID } from "../lib/solana/constants";
import { closeIntentIx } from "../lib/solana/ix";

const RETENTION_SECS = 30 * 86_400;
const net = process.argv[2];
if (net !== "devnet" && net !== "mainnet") throw new Error("first argument: devnet or mainnet");
const send = process.argv.includes("--send");
const kf = process.argv.indexOf("--keyfile");

const env = Object.fromEntries(fs.readFileSync("../.env", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1).trim()]));
const server = kf > 0
  ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.argv[kf + 1], "utf8"))))
  : Keypair.fromSecretKey(bs58.decode(env.SAYSO_SERVER_KEY));
const conn = new Connection(net === "mainnet" ? (process.env.MAINNET_RPC ?? "https://api.mainnet-beta.solana.com") : "https://api.devnet.solana.com", "confirmed");

const disc = (name: string) => createHash("sha256").update(`account:${name}`).digest().subarray(0, 8);

async function main() {
  const now = Math.floor(Date.now() / 1000);
  const intents = await conn.getProgramAccounts(SAYSO_PROGRAM_ID, { filters: [{ memcmp: { offset: 0, bytes: bs58.encode(disc("Intent")) } }] });
  // Intent: disc 8 | guard 32 | call_id 16 | destination 32 | mint 32 | amount 8 | naira_cash 8 | naira_fee 8 | slot 8 | unix_time 8
  // Guard:  disc 8 | multisig 32 | owner 32 | server 32
  const guards = new Map<string, { multisig: PublicKey; server: PublicKey } | null>();
  const due: { intent: PublicKey; multisig: PublicKey; lamports: number }[] = [];
  for (const { pubkey, account } of intents) {
    const d = account.data;
    if (Number(d.readBigInt64LE(152)) + RETENTION_SECS > now) continue;
    const g = new PublicKey(d.subarray(8, 40)).toBase58();
    if (!guards.has(g)) {
      const ga = await conn.getAccountInfo(new PublicKey(g));
      guards.set(g, ga ? { multisig: new PublicKey(ga.data.subarray(8, 40)), server: new PublicKey(ga.data.subarray(72, 104)) } : null);
    }
    const gi = guards.get(g);
    if (gi && gi.server.equals(server.publicKey)) due.push({ intent: pubkey, multisig: gi.multisig, lamports: account.lamports });
  }
  const sol = due.reduce((s, x) => s + x.lamports, 0) / 1e9;
  console.log(`${net}: ${intents.length} receipts, ${due.length} older than 30 days for server ${server.publicKey.toBase58()} (${sol.toFixed(6)} SOL of rent)`);
  if (!send || due.length === 0) return;
  for (let i = 0; i < due.length; i += 8) {
    const tx = new Transaction().add(...due.slice(i, i + 8).map((x) => closeIntentIx({ server: server.publicKey, multisig: x.multisig, intent: x.intent })));
    console.log("closed", await sendAndConfirmTransaction(conn, tx, [server], { commitment: "confirmed" }));
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
