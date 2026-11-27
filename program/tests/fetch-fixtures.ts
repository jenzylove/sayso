// Saves the Squads v4 ProgramConfig account from devnet so tests can create
// smart accounts against the real program bytecode (tests/fixtures/squads_v4.so,
// dumped with `solana program dump -u devnet SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf`).
import { Connection } from "@solana/web3.js";
import * as multisig from "@sqds/multisig";
import { writeFileSync } from "fs";

const conn = new Connection("https://api.devnet.solana.com", "confirmed");
const [pc] = multisig.getProgramConfigPda({});
const acc = await conn.getAccountInfo(pc);
if (!acc) throw new Error("Squads program config not found on devnet");
const cfg = await multisig.accounts.ProgramConfig.fromAccountAddress(conn, pc);
writeFileSync("tests/fixtures/squads_program_config.json", JSON.stringify({
  address: pc.toBase58(),
  owner: acc.owner.toBase58(),
  lamports: acc.lamports,
  data: Buffer.from(acc.data).toString("base64"),
  treasury: cfg.treasury.toBase58(),
}, null, 2));
console.log("saved", pc.toBase58(), "treasury", cfg.treasury.toBase58(), "creation fee", cfg.multisigCreationFee.toString());
