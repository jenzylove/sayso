// Real devnet end to end proof. Run: npx tsx scripts/devnet-e2e.ts
// Keys live outside the repo in C:\Users\LENOVO\sayso-launch\keys\e2e\.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { DEVNET_RPC, explorerAddress, explorerTx } from "../lib/solana/constants";
import { createFamilyAccount, approveAgents } from "../lib/solana/setup";
import { pay, payUnchecked } from "../lib/solana/pay";
import { readGuard, readIntent, recentPayouts, vaultBalance, findPaymentByIntent } from "../lib/solana/read";
import { createTestMint, mintTestUsdc } from "../lib/solana/testMint";
import { callIdBytes, newCallId } from "../lib/core/callId";
import { quote } from "../lib/core/quote";
import { formatNaira, formatUsdc } from "../lib/core/format";

const KEYS = "C:\\Users\\LENOVO\\sayso-launch\\keys";
const E2E = `${KEYS}\\e2e`;
const conn = new Connection(process.env.SOLANA_RPC || DEVNET_RPC, "confirmed");

function load(path: string): Keypair {
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, "utf8"))));
}
function loadOrCreate(name: string): Keypair {
  const p = `${E2E}\\${name}.json`;
  if (existsSync(p)) return load(p);
  const k = Keypair.generate();
  writeFileSync(p, JSON.stringify(Array.from(k.secretKey)));
  return k;
}
async function fund(payer: Keypair, to: PublicKey, lamports: number) {
  const have = await conn.getBalance(to, "confirmed");
  if (have >= lamports) return;
  await sendAndConfirmTransaction(conn, new Transaction().add(SystemProgram.transfer({ fromPubkey: payer.publicKey, toPubkey: to, lamports: lamports - have })), [payer]);
}

const lines: string[] = [];
const out = (s: string) => { console.log(s); lines.push(s); };
const check = (cond: boolean, what: string) => { if (!cond) throw new Error(`CHECK FAILED: ${what}`); out(`PASS  ${what}`); };

async function main() {
  mkdirSync(E2E, { recursive: true });
  const payer = load(`${KEYS}\\devnet-payer.json`);
  const son = loadOrCreate("son");
  const server = loadOrCreate("server");
  const agentA = loadOrCreate("agentA");
  const agentB = loadOrCreate("agentB");
  const attacker = loadOrCreate("attacker");

  const startBal = await conn.getBalance(payer.publicKey, "confirmed");
  out(`payer ${payer.publicKey.toBase58()} balance ${(startBal / LAMPORTS_PER_SOL).toFixed(4)} SOL`);

  await fund(payer, son.publicKey, 0.15 * LAMPORTS_PER_SOL);
  await fund(payer, server.publicKey, 0.06 * LAMPORTS_PER_SOL);

  const mint = await createTestMint(conn, payer);
  out(`test USDC mint ${mint.toBase58()} ${explorerAddress(mint, "devnet")}`);

  const CAP = 30_000_000n, MAX = 25_000_000n;
  const fam = await createFamilyAccount({ conn, son, serverPubkey: server.publicKey, mint, dailyCap: CAP, maxPerCall: MAX, agents: [agentA.publicKey] });
  out(`smart account ${fam.multisig.toBase58()} ${explorerAddress(fam.multisig, "devnet")}`);
  out(`setup txs: ${fam.txs.map((t) => explorerTx(t, "devnet")).join("  ")}`);
  await mintTestUsdc(conn, payer, mint, payer, fam.vault, 100_000_000n);

  const guard = await readGuard(conn, fam.multisig);
  check(!!guard && guard.server.equals(server.publicKey) && guard.owner.equals(son.publicKey) && guard.maxPerCall === MAX && !guard.paused, "guard on chain names the son as owner and our server key");

  let family = { multisig: fam.multisig, vault: fam.vault, spendingLimit: fam.spendingLimit, mint };
  const q = quote({ cashNaira: 20_000n, feeNaira: 200n, nairaPerUsdc: 1500 });
  out(`quote: ${formatNaira(q.totalNaira)} at 1500 per USDC = ${formatUsdc(q.usdcBaseUnits)} test USDC (${q.usdcBaseUnits} base units)`);

  // 1. pay approved agent A
  const call1 = newCallId();
  const r1 = await pay({ conn, server, family, callId: callIdBytes(call1), amount: q.usdcBaseUnits, naira_cash: 20_000n, naira_fee: 200n, destination: agentA.publicKey });
  check(r1.ok, `pay to approved agent A succeeds ${r1.ok ? explorerTx(r1.sig, "devnet") : JSON.stringify(r1.error)}`);
  if (!r1.ok) return;
  const ataA = getAssociatedTokenAddressSync(mint, agentA.publicKey);
  const balA = (await conn.getTokenAccountBalance(ataA, "confirmed")).value.amount;
  check(BigInt(balA) === q.usdcBaseUnits, `agent A received exactly ${q.usdcBaseUnits} base units`);
  const intent = await readIntent(conn, fam.multisig, callIdBytes(call1));
  check(!!intent && intent.nairaCash === 20_000n && intent.nairaFee === 200n && intent.destination.equals(agentA.publicKey), "intent account records naira cash, fee and destination");
  const found = await findPaymentByIntent(conn, r1.intent);
  check(found?.sig === r1.sig, "findPaymentByIntent returns the paying transaction");
  const recent = await recentPayouts(conn, fam.multisig, 5);
  check(recent.length === 1 && recent[0].callId === call1, "recentPayouts lists the payment");

  // 2. replay of the same call id
  const r2 = await pay({ conn, server, family, callId: callIdBytes(call1), amount: 1_000_000n, naira_cash: 1_000n, naira_fee: 100n, destination: agentA.publicKey });
  check(!r2.ok && r2.error.code === "AlreadyPaid", `replay of the same call id is refused: ${!r2.ok ? r2.error.code : "paid twice"}`);

  // 3. hack the server: unapproved agent, sent with no preflight so it lands on chain
  const hack = await payUnchecked({ conn, server, family, callId: callIdBytes(newCallId()), amount: 1_000_000n, naira_cash: 1_000n, naira_fee: 100n, destination: attacker.publicKey });
  check(!hack.ok && !!hack.sig && hack.error.code === "InvalidDestination", `unapproved destination lands as a failed tx with InvalidDestination ${hack.sig ? explorerTx(hack.sig, "devnet") : ""}`);
  if (hack.sig) {
    const st = await conn.getSignatureStatus(hack.sig, { searchTransactionHistory: true });
    check(!!st.value?.err, "the failed transaction is recorded on chain with an error status");
  }
  const attackerAta = getAssociatedTokenAddressSync(mint, attacker.publicKey);
  check((await conn.getAccountInfo(attackerAta)) === null, "attacker has no token account and received nothing");

  // 3b. unapproved agent B before approval
  const preB = await payUnchecked({ conn, server, family, callId: callIdBytes(newCallId()), amount: 1_000_000n, naira_cash: 1_000n, naira_fee: 100n, destination: agentB.publicKey });
  check(!preB.ok && preB.error.code === "InvalidDestination", "agent B is refused before the son approves");

  // 4. son approves agent B
  const ap = await approveAgents({ conn, son, multisig: fam.multisig, oldSpendingLimit: fam.spendingLimit, mint, dailyCap: CAP, agents: [agentA.publicKey, agentB.publicKey] });
  out(`approve agent B config tx ${explorerTx(ap.tx, "devnet")}`);
  family = { ...family, spendingLimit: ap.spendingLimit };
  const call3 = newCallId();
  const r3 = await pay({ conn, server, family, callId: callIdBytes(call3), amount: 5_000_000n, naira_cash: 7_000n, naira_fee: 100n, destination: agentB.publicKey });
  check(r3.ok, `pay to newly approved agent B succeeds ${r3.ok ? explorerTx(r3.sig, "devnet") : JSON.stringify(r3.error)}`);
  if (r3.ok) {
    const balB = (await conn.getTokenAccountBalance(getAssociatedTokenAddressSync(mint, agentB.publicKey), "confirmed")).value.amount;
    check(BigInt(balB) === 5_000_000n, "agent B received exactly 5 test USDC");
  }
  const vb = await vaultBalance(conn, fam.vault, mint);
  check(vb === 100_000_000n - q.usdcBaseUnits - 5_000_000n, `vault balance adds up (${formatUsdc(vb)} left)`);

  const spent = startBal - (await conn.getBalance(payer.publicKey, "confirmed"));
  out(`payer spent ${(spent / LAMPORTS_PER_SOL).toFixed(4)} SOL this run`);
  out(`RESULT_JSON ${JSON.stringify({ mint: mint.toBase58(), multisig: fam.multisig.toBase58(), pay1: r1.sig, replay: r2.ok ? null : r2.error.code, hackSig: hack.sig, approveTx: ap.tx, pay3: r3.ok ? r3.sig : null })}`);
  writeFileSync(`${E2E}\\last-run.txt`, lines.join("\n"));
}

main().catch((e) => { console.error(e, e?.stack); process.exit(1); });
