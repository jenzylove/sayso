// Spike: does a Squads v4 spending limit let a server key pay ONLY listed
// destinations, ONLY up to a daily cap, and nothing else? Devnet, real txs.
import * as fs from "fs";
import {
  Connection, Keypair, PublicKey, LAMPORTS_PER_SOL, SystemProgram,
  Transaction, TransactionMessage, TransactionInstruction, sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  createMint, getOrCreateAssociatedTokenAccount, mintTo, getAccount,
  createTransferInstruction, getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import * as multisig from "@sqds/multisig";

const { Permission, Permissions } = multisig.types;
const RPC = process.env.RPC ?? "https://api.devnet.solana.com";
const conn = new Connection(RPC, "confirmed");
const MEMO = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const tx = (s: string) => `https://explorer.solana.com/tx/${s}?cluster=devnet`;
const out: string[] = [];
const log = (s: string) => { console.log(s); out.push(s); };

function key(name: string): Keypair {
  const p = `keys/${name}.json`;
  if (fs.existsSync(p)) return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p, "utf8"))));
  const k = Keypair.generate();
  fs.mkdirSync("keys", { recursive: true });
  fs.writeFileSync(p, JSON.stringify(Array.from(k.secretKey)));
  return k;
}

async function send(ixs: TransactionInstruction[], signers: Keypair[]) {
  const t = new Transaction().add(...ixs);
  return sendAndConfirmTransaction(conn, t, signers, { commitment: "confirmed" });
}

async function expectFail(label: string, fn: () => Promise<string>) {
  try {
    const s = await fn();
    log(`FAIL (it went through!) ${label}: ${tx(s)}`);
    return false;
  } catch (e: any) {
    const logs: string[] = e?.logs ?? e?.transactionLogs ?? [];
    const why = logs.find((l) => /Error Code|Error Message|custom program error|failed/i.test(l)) ?? String(e?.message ?? e).slice(0, 200);
    log(`OK refused  ${label}: ${why}`);
    return true;
  }
}

async function main() {
  const son = key("son");          // owner of mum's smart account
  const server = key("server");    // Sayso phone server key
  const agentA = key("agentA");    // approved POS agent payout address
  const agentB = key("agentB");    // NOT approved
  const attacker = key("attacker");

  const bal = await conn.getBalance(son.publicKey);
  log(`son ${son.publicKey.toBase58()} balance ${bal / LAMPORTS_PER_SOL} SOL`);
  if (bal < 0.1 * LAMPORTS_PER_SOL) {
    const sig = await conn.requestAirdrop(son.publicKey, 2 * LAMPORTS_PER_SOL);
    await conn.confirmTransaction(sig, "confirmed");
    log(`airdrop ${tx(sig)}`);
  }
  // server and attacker pay their own fees
  await send([
    SystemProgram.transfer({ fromPubkey: son.publicKey, toPubkey: server.publicKey, lamports: 0.02 * LAMPORTS_PER_SOL }),
    SystemProgram.transfer({ fromPubkey: son.publicKey, toPubkey: attacker.publicKey, lamports: 0.02 * LAMPORTS_PER_SOL }),
  ], [son]);

  // Test USDC (devnet, 6 decimals)
  const mint = await createMint(conn, son, son.publicKey, null, 6);
  log(`test USDC mint ${mint.toBase58()}`);

  // Mum's smart account: son is the only member, threshold 1, no config authority
  const createKey = Keypair.generate();
  const [msPda] = multisig.getMultisigPda({ createKey: createKey.publicKey });
  const [vault] = multisig.getVaultPda({ multisigPda: msPda, index: 0 });
  const [pcPda] = multisig.getProgramConfigPda({});
  const pc = await multisig.accounts.ProgramConfig.fromAccountAddress(conn, pcPda);
  const s1 = await multisig.rpc.multisigCreateV2({
    connection: conn, treasury: pc.treasury, createKey, creator: son, multisigPda: msPda,
    configAuthority: null, threshold: 1, timeLock: 0, rentCollector: null,
    members: [{ key: son.publicKey, permissions: Permissions.all() }],
    sendOptions: { skipPreflight: false },
  });
  await conn.confirmTransaction(s1, "confirmed");
  log(`smart account ${msPda.toBase58()} vault ${vault.toBase58()} ${tx(s1)}`);

  const vaultAta = await getOrCreateAssociatedTokenAccount(conn, son, mint, vault, true);
  await mintTo(conn, son, mint, vaultAta.address, son, 100_000_000); // 100 test USDC
  const ataA = await getOrCreateAssociatedTokenAccount(conn, son, mint, agentA.publicKey);
  const ataB = await getOrCreateAssociatedTokenAccount(conn, son, mint, agentB.publicKey);
  const ataX = await getOrCreateAssociatedTokenAccount(conn, son, mint, attacker.publicKey);

  // Spending limit: server only, agentA only, 30 USDC per day
  const slCreate = Keypair.generate().publicKey;
  const [slPda] = multisig.getSpendingLimitPda({ multisigPda: msPda, createKey: slCreate });
  const idx = 1n;
  await multisig.rpc.configTransactionCreate({
    connection: conn, feePayer: son, multisigPda: msPda, transactionIndex: idx, creator: son.publicKey,
    actions: [{
      __kind: "AddSpendingLimit", createKey: slCreate, vaultIndex: 0, mint, amount: 30_000_000,
      period: multisig.types.Period.Day, members: [server.publicKey], destinations: [agentA.publicKey],
    }],
  }).then((s) => conn.confirmTransaction(s, "confirmed"));
  await multisig.rpc.proposalCreate({ connection: conn, feePayer: son, creator: son, multisigPda: msPda, transactionIndex: idx })
    .then((s) => conn.confirmTransaction(s, "confirmed"));
  await multisig.rpc.proposalApprove({ connection: conn, feePayer: son, member: son, multisigPda: msPda, transactionIndex: idx })
    .then((s) => conn.confirmTransaction(s, "confirmed"));
  const s2 = await multisig.rpc.configTransactionExecute({
    connection: conn, feePayer: son, member: son, multisigPda: msPda, transactionIndex: idx, rentPayer: son, spendingLimits: [slPda],
  });
  await conn.confirmTransaction(s2, "confirmed");
  log(`spending limit ${slPda.toBase58()} (server, agentA only, 30/day) ${tx(s2)}`);

  const use = (to: PublicKey, amount: number, member: PublicKey = server.publicKey) =>
    multisig.instructions.spendingLimitUse({
      multisigPda: msPda, member, spendingLimit: slPda, mint, vaultIndex: 0, amount, decimals: 6, destination: to,
    });
  const memo = (text: string) => new TransactionInstruction({ programId: MEMO, keys: [], data: Buffer.from(text) });

  // 1. allowed: server pays agentA 20 USDC with a naira memo in the same tx
  const ok1 = await send([use(agentA.publicKey, 20_000_000), memo("sayso:call123:NGN20000")], [server]);
  log(`OK paid     server -> agentA 20 USDC + memo: ${tx(ok1)}`);

  // 2. unlisted destination
  await expectFail("server -> agentB (not approved) 1 USDC", () => send([use(agentB.publicKey, 1_000_000)], [server]));
  // 3. attacker as destination
  await expectFail("server -> attacker 1 USDC", () => send([use(attacker.publicKey, 1_000_000)], [server]));
  // 4. over the daily cap (20 used, 15 more = 35 > 30)
  await expectFail("server -> agentA 15 USDC (over 30/day cap)", () => send([use(agentA.publicKey, 15_000_000)], [server]));
  // 5. non member uses the limit
  await expectFail("attacker uses the spending limit", () => send([use(attacker.publicKey, 1_000_000, attacker.publicKey)], [attacker]));
  // 6. server tries to change the rules (add itself as a member)
  await expectFail("server creates config tx to add itself as member", () => multisig.rpc.configTransactionCreate({
    connection: conn, feePayer: server, multisigPda: msPda, transactionIndex: 2n, creator: server.publicKey,
    actions: [{ __kind: "AddMember", newMember: { key: server.publicKey, permissions: Permissions.all() } }],
  }));
  // 7. server tries a raw vault transaction draining to attacker
  await expectFail("server creates vault tx sending all to attacker", async () => {
    const msg = new TransactionMessage({
      payerKey: vault, recentBlockhash: (await conn.getLatestBlockhash()).blockhash,
      instructions: [createTransferInstruction(vaultAta.address, ataX.address, vault, 80_000_000)],
    });
    return multisig.rpc.vaultTransactionCreate({
      connection: conn, feePayer: server, multisigPda: msPda, transactionIndex: 2n, creator: server.publicKey,
      vaultIndex: 0, ephemeralSigners: 0, transactionMessage: msg,
    });
  });
  // 8. allowed again under the cap: 10 more (total 30)
  const ok2 = await send([use(agentA.publicKey, 10_000_000)], [server]);
  log(`OK paid     server -> agentA 10 USDC (now at cap 30): ${tx(ok2)}`);

  const v = await getAccount(conn, vaultAta.address);
  const a = await getAccount(conn, ataA.address);
  const b = await getAccount(conn, ataB.address);
  const x = await getAccount(conn, ataX.address);
  log(`balances: vault ${Number(v.amount) / 1e6}, agentA ${Number(a.amount) / 1e6}, agentB ${Number(b.amount) / 1e6}, attacker ${Number(x.amount) / 1e6}`);
  fs.writeFileSync("result.txt", out.join("\n") + "\n");
  fs.writeFileSync("state.json", JSON.stringify({ mint: mint.toBase58(), multisig: msPda.toBase58(), vault: vault.toBase58(), spendingLimit: slPda.toBase58() }, null, 2));
}

main().catch((e) => { console.error(e?.logs ?? e); process.exit(1); });
