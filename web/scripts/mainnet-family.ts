// The son's side on mainnet, run from his own machine with his own key (never on the server).
//   npx tsx scripts/mainnet-family.ts create <sonKeyFile> <pin> <mumName> <sonName> <firstAgentCode>
//   npx tsx scripts/mainnet-family.ts approve <sonKeyFile> <familyId> <agentCode>
//   npx tsx scripts/mainnet-family.ts pin <familyId> <newPin>
//   npx tsx scripts/mainnet-family.ts tokens <familyId>   (new son and call links; old ones stop working)
//   npx tsx scripts/mainnet-family.ts show <familyId>
// Reads Supabase keys from ../.env. Mainnet USDC, real money: limits are small on purpose.
import * as fs from "fs";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { createClient } from "@supabase/supabase-js";
import { createFamilyAccount, approveAgents } from "../lib/solana/setup";
import { hashPin } from "../lib/core/pin";
import { MAINNET_USDC } from "../lib/solana/constants";

const env = Object.fromEntries(fs.readFileSync("../.env", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1)]));
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const conn = new Connection(process.env.MAINNET_RPC ?? "https://api.mainnet-beta.solana.com", "confirmed");
const SERVER = new PublicKey("Bxg8uShKEXD2SUB2TjTWi5cbPcdUiL8RLSkiEdS5kADC");
const DAILY_CAP = 20_000_000n;   // 20 USDC a day
const MAX_PER_CALL = 12_000_000n; // 12 USDC a payment
const tx = (s: string) => `https://explorer.solana.com/tx/${s}`;
const key = (f: string) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(f, "utf8"))));

async function agent(code: string) {
  const { data, error } = await db.from("agents").select("*").eq("code", code.toUpperCase()).eq("network", "mainnet").maybeSingle();
  if (error || !data) throw new Error(`No mainnet agent ${code}`);
  return data as { id: string; code: string; payout_address: string; account_name: string; bank_name: string };
}

async function create(sonFile: string, pin: string, mumName: string, sonName: string, code: string) {
  const son = key(sonFile);
  const a = await agent(code);
  const acct = await createFamilyAccount({ conn, son, serverPubkey: SERVER, mint: MAINNET_USDC, dailyCap: DAILY_CAP, maxPerCall: MAX_PER_CALL, agents: [new PublicKey(a.payout_address)] });
  const { hash, salt } = hashPin(pin);
  const { data: fam, error } = await db.from("families").insert({
    son_name: sonName, son_phone: "owner", son_wallet: son.publicKey.toBase58(), mum_name: mumName, mum_phone: "owner", mum_language: "en",
    multisig: acct.multisig.toBase58(), vault: acct.vault.toBase58(), guard: acct.guard.toBase58(), network: "mainnet",
    mint: MAINNET_USDC.toBase58(), daily_cap: DAILY_CAP.toString(), max_per_call: MAX_PER_CALL.toString(),
    pin_hash: hash, pin_salt: salt, spending_limit: acct.spendingLimit.toBase58(),
  }).select("id").single();
  if (error) throw new Error(error.message);
  await db.from("family_agents").insert({ family_id: fam.id, agent_id: a.id, status: "approved", approved_tx: acct.txs[1] });
  console.log("family", fam.id);
  console.log("send USDC (Solana) to the vault:", acct.vault.toBase58());
  console.log("vault USDC account:", getAssociatedTokenAddressSync(MAINNET_USDC, acct.vault, true).toBase58());
  acct.txs.forEach((t) => console.log(tx(t)));
}

async function approve(sonFile: string, familyId: string, code: string) {
  const son = key(sonFile);
  const { data: fam, error } = await db.from("families").select("*").eq("id", familyId).single();
  if (error || !fam) throw new Error("No such family");
  const a = await agent(code);
  const { data: rows } = await db.from("family_agents").select("agents(payout_address)").eq("family_id", familyId).eq("status", "approved");
  const current = ((rows ?? []) as unknown as Array<{ agents: { payout_address: string } }>).map((r) => r.agents.payout_address);
  if (current.includes(a.payout_address)) return console.log("already approved");
  const r = await approveAgents({ conn, son, multisig: new PublicKey(fam.multisig), oldSpendingLimit: new PublicKey(fam.spending_limit), mint: MAINNET_USDC, dailyCap: BigInt(fam.daily_cap), agents: [...current, a.payout_address].map((x) => new PublicKey(x)) });
  await db.from("families").update({ spending_limit: r.spendingLimit.toBase58() }).eq("id", familyId);
  await db.from("family_agents").upsert({ family_id: familyId, agent_id: a.id, status: "approved", approved_tx: r.tx }, { onConflict: "family_id,agent_id" });
  console.log(`approved ${a.code} (${a.account_name}, ${a.bank_name})`, tx(r.tx));
}

async function setPin(familyId: string, pin: string) {
  const { hash, salt } = hashPin(pin);
  const { error } = await db.from("families").update({ pin_hash: hash, pin_salt: salt, pin_failures: 0, locked: false }).eq("id", familyId);
  if (error) throw new Error(error.message);
  console.log("PIN updated");
}

async function tokens(familyId: string) {
  const { createHash, randomBytes } = await import("crypto");
  const h = (t: string) => createHash("sha256").update(`sayso-token:${t}`).digest("hex");
  const son = randomBytes(32).toString("hex"), call = randomBytes(32).toString("hex");
  const { error } = await db.from("families").update({ son_token_hash: h(son), call_token_hash: h(call) }).eq("id", familyId);
  if (error) throw new Error(error.message);
  const base = process.env.BASE ?? "https://sayso-mainnet.vercel.app";
  console.log("mum's call link:", `${base}/call/${call}`);
  console.log("son's page:     ", `${base}/son/${familyId}#t=${son}`);
}

async function show(familyId: string) {
  const { data: fam } = await db.from("families").select("*").eq("id", familyId).single();
  const bal = await conn.getTokenAccountBalance(getAssociatedTokenAddressSync(MAINNET_USDC, new PublicKey(fam.vault), true)).catch(() => null);
  console.log({ mum: fam.mum_name, vault: fam.vault, usdc: bal?.value.uiAmountString ?? "0", locked: fam.locked });
}

const [cmd, ...a] = process.argv.slice(2);
(cmd === "create" ? create(a[0], a[1], a[2], a[3], a[4]) : cmd === "approve" ? approve(a[0], a[1], a[2]) : cmd === "pin" ? setPin(a[0], a[1]) : cmd === "tokens" ? tokens(a[0]) : show(a[0])).catch((e) => { console.error(e?.message ?? e); process.exit(1); });
