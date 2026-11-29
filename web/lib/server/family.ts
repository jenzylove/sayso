import { issueTokens } from "./access";
import "server-only";
import { Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction, LAMPORTS_PER_SOL } from "@solana/web3.js";
import bs58 from "bs58";
import { createFamilyAccount, approveAgents } from "@/lib/solana/setup";
import { mintTestUsdc } from "@/lib/solana/testMint";
import { getNetwork } from "@/lib/solana/constants";
import { hashPin, isValidPin } from "@/lib/core/pin";
import { createFamily, getAgentByCode, requestAgent, markAgentApproved, logEvent } from "@/lib/db/repo";
import { db } from "@/lib/db/client";
import { conn, funderKey, serverKey, testMint } from "./env";
import { ToolError } from "./tools";
import { approvedAgentAddresses, getFamilyChain, setFamilySpendingLimit } from "./store";

export const DEMO_AGENT_CODE = "MUSA";
const DEMO_DAILY_CAP = 60_000_000n;      // 60 test USDC per day
const DEMO_MAX_PER_CALL = 40_000_000n;   // 40 test USDC per payment
const DEMO_START_BALANCE = 100_000_000n; // 100 test USDC

/** Devnet only. A visitor becomes the son: a real Squads smart account, guard and spending limit, funded with test USDC. */
export async function createDemoFamily(p: { mumName?: string; sonName?: string; pin: string }) {
  if (!isValidPin(p.pin)) throw new ToolError("bad_pin", "Choose a PIN of 4 to 6 digits.");
  if (getNetwork() !== "devnet") throw new ToolError("devnet_only", "Demo accounts are created on the test network only.");
  const c = conn();
  const demoAgent = await getAgentByCode(DEMO_AGENT_CODE, "devnet");
  if (!demoAgent) throw new ToolError("no_demo_agent", "The demo agent is not set up yet.");

  const funder = funderKey();
  if ((await c.getBalance(funder.publicKey)) < 0.15 * LAMPORTS_PER_SOL) throw new ToolError("demo_out_of_fuel", "The demo has run out of test SOL for new accounts. Please try again later.");
  const son = Keypair.generate();
  await sendAndConfirmTransaction(c, new Transaction().add(
    SystemProgram.transfer({ fromPubkey: funder.publicKey, toPubkey: son.publicKey, lamports: Math.round(0.03 * LAMPORTS_PER_SOL) }),
  ), [funder], { commitment: "confirmed" });

  const mint = testMint();
  const acct = await createFamilyAccount({
    conn: c, son, serverPubkey: serverKey().publicKey, mint,
    dailyCap: DEMO_DAILY_CAP, maxPerCall: DEMO_MAX_PER_CALL, agents: [new PublicKey(demoAgent.payout_address)],
  });
  const fundTx = await mintTestUsdc(c, funder, mint, funder, acct.vault, DEMO_START_BALANCE);

  const { hash, salt } = hashPin(p.pin);
  const fam = await createFamily({
    sonName: p.sonName?.trim() || "Tunde", sonPhone: "demo", sonWallet: son.publicKey.toBase58(),
    mumName: p.mumName?.trim() || "Mama", mumPhone: "demo", mumLanguage: "en",
    multisig: acct.multisig.toBase58(), vault: acct.vault.toBase58(), guard: acct.guard.toBase58(),
    network: "devnet", mint: mint.toBase58(), dailyCap: DEMO_DAILY_CAP, maxPerCall: DEMO_MAX_PER_CALL,
  });
  const { error } = await db().from("families").update({
    pin_hash: hash, pin_salt: salt, spending_limit: acct.spendingLimit.toBase58(), demo_son_secret: bs58.encode(son.secretKey),
  }).eq("id", fam.id);
  if (error) throw new Error(`saving family keys: ${error.message}`);

  await requestAgent(fam.id, demoAgent.id);
  await markAgentApproved(fam.id, demoAgent.id, acct.txs[1]);
  await logEvent(fam.id, "family_created", { txs: [...acct.txs, fundTx] });
  const tokens = await issueTokens(fam.id);
  return { familyId: fam.id, ...tokens, multisig: acct.multisig.toBase58(), vault: acct.vault.toBase58(), txs: [...acct.txs, fundTx] };
}

/** The son approves an agent: a Squads config transaction replaces the spending limit with the new list. */
export async function approveAgentForFamily(familyId: string, agentCode: string) {
  const fam = await getFamilyChain(familyId);
  if (!fam) throw new ToolError("unknown_family", "No family with that id.");
  if (!fam.demo_son_secret) throw new ToolError("son_signs", "On mainnet the son approves from his own wallet.");
  if (!fam.spending_limit) throw new ToolError("no_limit", "No spending limit on chain.");
  const agent = await getAgentByCode(agentCode.toUpperCase(), fam.network);
  if (!agent || !agent.active) throw new ToolError("unknown_agent", "No active agent with that code. New agents must finish their bank check first.");
  if (fam.network === "devnet" && agent.code === "BAYO") throw new ToolError("reserved", "Bayo stays unapproved in the demo, so the theft test against him keeps working. Try Kemi.");
  const current = await approvedAgentAddresses(fam.id);
  if (current.includes(agent.payout_address)) return { alreadyApproved: true };
  const son = Keypair.fromSecretKey(bs58.decode(fam.demo_son_secret));
  const agents = [...current, agent.payout_address].map((a) => new PublicKey(a));
  const r = await approveAgents({
    conn: conn(), son, multisig: new PublicKey(fam.multisig), oldSpendingLimit: new PublicKey(fam.spending_limit),
    mint: new PublicKey(fam.mint), dailyCap: BigInt(fam.daily_cap), agents,
  });
  await setFamilySpendingLimit(fam.id, r.spendingLimit.toBase58());
  await requestAgent(fam.id, agent.id);
  await markAgentApproved(fam.id, agent.id, r.tx);
  await logEvent(fam.id, "agent_approved", { agent_code: agent.code, tx: r.tx });
  return { alreadyApproved: false, tx: r.tx, spendingLimit: r.spendingLimit.toBase58() };
}
