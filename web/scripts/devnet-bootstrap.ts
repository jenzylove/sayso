// One time devnet setup: demo funder key (from the devnet payer file) and a shared "test USDC" mint.
// Writes DEMO_FUNDER_KEY and DEVNET_TEST_MINT to ../.env if missing. Devnet only.
import * as fs from "fs";
import { Connection, Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import { createTestMint } from "../lib/solana/testMint";

const envText = fs.readFileSync("../.env", "utf8");
const has = (k: string) => new RegExp(`^${k}=.`, "m").test(envText);
const conn = new Connection("https://api.devnet.solana.com", "confirmed");
const payer = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync("C:/Users/LENOVO/sayso-launch/keys/devnet-payer.json", "utf8"))));
(async () => {
  let add = "";
  if (!has("DEMO_FUNDER_KEY")) add += `DEMO_FUNDER_KEY=${bs58.encode(payer.secretKey)}\nDEMO_FUNDER_PUBKEY=${payer.publicKey.toBase58()}\n`;
  if (!has("DEVNET_TEST_MINT")) {
    const mint = await createTestMint(conn, payer);
    add += `DEVNET_TEST_MINT=${mint.toBase58()}\n`;
    console.log("test USDC mint", mint.toBase58());
  }
  if (add) fs.appendFileSync("../.env", add);
  console.log("funder", payer.publicKey.toBase58(), (await conn.getBalance(payer.publicKey)) / 1e9, "SOL");
})();
