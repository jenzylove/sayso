// Devnet demo agents, clearly labelled as demo: MUSA (the son approves him in every demo family)
// and BAYO (never approved; used by the "pay an agent her son never approved" attack).
// Wallet keys are kept outside the repo in sayso-launch/keys/demo-agents.
import * as fs from "fs";
import { Keypair } from "@solana/web3.js";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(fs.readFileSync("../.env", "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1)]));
const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const dir = "C:/Users/LENOVO/sayso-launch/keys/demo-agents";
fs.mkdirSync(dir, { recursive: true });

function wallet(code: string): Keypair {
  const p = `${dir}/${code}.json`;
  if (fs.existsSync(p)) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
  const k = Keypair.generate();
  fs.writeFileSync(p, JSON.stringify(Array.from(k.secretKey)));
  return k;
}

(async () => {
  for (const a of [
    { code: "MUSA", display_name: "Musa (demo agent)", account_name: "MUSA IBRAHIM (DEMO)", fee_naira: 200 },
    { code: "BAYO", display_name: "Bayo (demo agent)", account_name: "BAYO ADEYEMI (DEMO)", fee_naira: 100 },
    { code: "KEMI", display_name: "Kemi (demo agent)", account_name: "KEMI OKAFOR (DEMO)", fee_naira: 150 },
  ]) {
    const w = wallet(a.code);
    const { error } = await db.from("agents").upsert({
      ...a, bank_name: "Test bank (devnet)", account_last4: "0000", payout_address: w.publicKey.toBase58(), network: "devnet", active: true,
    }, { onConflict: "code" });
    if (error) throw new Error(error.message);
    console.log(a.code, w.publicKey.toBase58());
  }
})();
