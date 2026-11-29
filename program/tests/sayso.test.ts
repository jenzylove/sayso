// Sayso program tests: the real Squads v4 program and config (cloned from
// devnet into solana-test-validator) + the sayso program. Every money rule the
// product claims is tested here. Set RPC to run the same suite on devnet.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { createHash } from "crypto";
import {
  Connection, Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction,
  TransactionMessage, ComputeBudgetProgram, LAMPORTS_PER_SOL, sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  TOKEN_PROGRAM_ID, MINT_SIZE, ACCOUNT_SIZE, createInitializeMint2Instruction,
  createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync,
  createMintToInstruction, createTransferInstruction, AccountLayout,
} from "@solana/spl-token";
import * as multisig from "@sqds/multisig";

const SQUADS = new PublicKey("SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf");
const PROGRAM_ID = new PublicKey(process.env.SAYSO_PROGRAM_ID ?? JSON.parse(readFileSync("target/idl/sayso.json", "utf8")).address);
const { Permissions } = multisig.types;

const disc = (name: string) => createHash("sha256").update(`global:${name}`).digest().subarray(0, 8);
const u64 = (n: bigint | number) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const pda = (seeds: (Buffer | Uint8Array)[]) => PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];

const conn = new Connection(process.env.RPC ?? "http://127.0.0.1:8899", "confirmed");
const son = Keypair.generate();
const server = Keypair.generate();
const attacker = Keypair.generate();
const agentA = Keypair.generate();
const agentB = Keypair.generate();
const mintKp = Keypair.generate();
const mint = mintKp.publicKey;
let msPda: PublicKey, vault: PublicKey, guard: PublicKey, member: PublicKey, spendingLimit: PublicKey;
let vaultAta: PublicKey, ataA: PublicKey, ataB: PublicKey, ataX: PublicKey;
const CAP = 30_000_000n;       // 30 test USDC per day (Squads)
const MAX_PER_CALL = 25_000_000n; // 25 per call (sayso)

type Res = { ok: true; sig: string } | { ok: false; logs: string };
async function send(ixs: TransactionInstruction[], signers: Keypair[]): Promise<Res> {
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }), ...ixs);
  try {
    const sig = await sendAndConfirmTransaction(conn, tx, signers, { commitment: "confirmed" });
    return { ok: true, sig };
  } catch (e: any) {
    const logs = (e?.logs ?? e?.transactionLogs ?? []).join("\n");
    return { ok: false, logs: logs + "\n" + String(e?.message ?? e) };
  }
}
function ok(r: Res, label: string) {
  if (!r.ok) assert.fail(`${label} failed:\n${r.logs}`);
  return r;
}
function refused(r: Res, expect: RegExp, label: string) {
  assert.ok(!r.ok, `${label}: expected a refusal but it went through`);
  assert.match((r as any).logs, expect, `${label}: wrong reason\n${(r as any).logs}`);
}
async function tokenBalance(ata: PublicKey): Promise<bigint> {
  const a = await conn.getAccountInfo(ata);
  return a ? AccountLayout.decode(a.data).amount : 0n;
}

// sayso instruction builders (hand rolled from the IDL layout)
function initGuardIx(owner: Keypair, ms: PublicKey, srv: PublicKey, max: bigint) {
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: owner.publicKey, isSigner: true, isWritable: true },
      { pubkey: ms, isSigner: false, isWritable: false },
      { pubkey: pda([Buffer.from("guard"), ms.toBuffer()]), isSigner: false, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.concat([disc("init_guard"), srv.toBuffer(), u64(max)]),
  });
}
function updateGuardIx(owner: Keypair, o: { server?: PublicKey; max?: bigint; paused?: boolean }) {
  const opt = (b?: Buffer) => (b ? Buffer.concat([Buffer.from([1]), b]) : Buffer.from([0]));
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: owner.publicKey, isSigner: true, isWritable: false },
      { pubkey: guard, isSigner: false, isWritable: true },
    ],
    data: Buffer.concat([
      disc("update_guard"),
      opt(o.server?.toBuffer()),
      opt(o.max !== undefined ? u64(o.max) : undefined),
      opt(o.paused !== undefined ? Buffer.from([o.paused ? 1 : 0]) : undefined),
    ]),
  });
}
function intentPda(callId: Buffer) { return pda([Buffer.from("intent"), msPda.toBuffer(), callId]); }
const daily = () => pda([Buffer.from("daily"), msPda.toBuffer()]);
let limitOverride: PublicKey | null = null; // a fake spending limit, for one test
function closeIntentIx(signer: PublicKey, callId: Buffer) {
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: signer, isSigner: true, isWritable: true },
      { pubkey: guard, isSigner: false, isWritable: false },
      { pubkey: intentPda(callId), isSigner: false, isWritable: true },
    ],
    data: disc("close_intent"),
  });
}
function payIx(signer: PublicKey, callId: Buffer, amount: bigint, dest: PublicKey, naira = 20_000n, fee = 200n) {
  return new TransactionInstruction({
    programId: PROGRAM_ID,
    keys: [
      { pubkey: signer, isSigner: true, isWritable: true },
      { pubkey: guard, isSigner: false, isWritable: true },
      { pubkey: intentPda(callId), isSigner: false, isWritable: true },
      { pubkey: member, isSigner: false, isWritable: false },
      { pubkey: msPda, isSigner: false, isWritable: false },
      { pubkey: limitOverride ?? spendingLimit, isSigner: false, isWritable: true },
      { pubkey: vault, isSigner: false, isWritable: true },
      { pubkey: dest, isSigner: false, isWritable: true },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: vaultAta, isSigner: false, isWritable: true },
      { pubkey: getAssociatedTokenAddressSync(mint, dest), isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SQUADS, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: daily(), isSigner: false, isWritable: true },
    ],
    data: Buffer.concat([disc("pay"), callId, u64(amount), Buffer.from([6]), u64(naira), u64(fee)]),
  });
}
const callId = (n: number) => { const b = Buffer.alloc(16); b.writeUInt32LE(n); return b; };

before(async () => {
  const pcAddr = multisig.getProgramConfigPda({})[0];
  const pc = { treasury: (await multisig.accounts.ProgramConfig.fromAccountAddress(conn, pcAddr)).treasury.toBase58() };
  for (const k of [son, server, attacker]) {
    const sig = await conn.requestAirdrop(k.publicKey, 10 * LAMPORTS_PER_SOL);
    await conn.confirmTransaction(sig, "confirmed");
  }

  // test USDC
  ok(await send([
    SystemProgram.createAccount({ fromPubkey: son.publicKey, newAccountPubkey: mint, lamports: await conn.getMinimumBalanceForRentExemption(MINT_SIZE), space: MINT_SIZE, programId: TOKEN_PROGRAM_ID }),
    createInitializeMint2Instruction(mint, 6, son.publicKey, null),
  ], [son, mintKp]), "mint");

  // mum's smart account, son only member
  const createKey = Keypair.generate();
  msPda = multisig.getMultisigPda({ createKey: createKey.publicKey })[0];
  vault = multisig.getVaultPda({ multisigPda: msPda, index: 0 })[0];
  ok(await send([multisig.instructions.multisigCreateV2({
    treasury: new PublicKey(pc.treasury), createKey: createKey.publicKey, creator: son.publicKey, multisigPda: msPda,
    configAuthority: null, threshold: 1, timeLock: 0, rentCollector: null,
    members: [{ key: son.publicKey, permissions: Permissions.all() }],
  })], [son, createKey]), "multisig");

  vaultAta = getAssociatedTokenAddressSync(mint, vault, true);
  ataA = getAssociatedTokenAddressSync(mint, agentA.publicKey);
  ataB = getAssociatedTokenAddressSync(mint, agentB.publicKey);
  ataX = getAssociatedTokenAddressSync(mint, attacker.publicKey);
  ok(await send([
    createAssociatedTokenAccountIdempotentInstruction(son.publicKey, vaultAta, vault, mint),
    createAssociatedTokenAccountIdempotentInstruction(son.publicKey, ataA, agentA.publicKey, mint),
    createAssociatedTokenAccountIdempotentInstruction(son.publicKey, ataB, agentB.publicKey, mint),
    createAssociatedTokenAccountIdempotentInstruction(son.publicKey, ataX, attacker.publicKey, mint),
    createMintToInstruction(mint, vaultAta, son.publicKey, 100_000_000n),
  ], [son]), "atas");

  guard = pda([Buffer.from("guard"), msPda.toBuffer()]);
  member = pda([Buffer.from("member"), msPda.toBuffer()]);

  // spending limit: member PDA only, agent A only, 30/day
  const slKey = Keypair.generate().publicKey;
  spendingLimit = multisig.getSpendingLimitPda({ multisigPda: msPda, createKey: slKey })[0];
  ok(await send([
    multisig.instructions.configTransactionCreate({
      multisigPda: msPda, transactionIndex: 1n, creator: son.publicKey,
      actions: [{ __kind: "AddSpendingLimit", createKey: slKey, vaultIndex: 0, mint, amount: CAP,
        period: multisig.types.Period.Day, members: [member], destinations: [agentA.publicKey] }],
    }),
    multisig.instructions.proposalCreate({ multisigPda: msPda, transactionIndex: 1n, creator: son.publicKey }),
    multisig.instructions.proposalApprove({ multisigPda: msPda, transactionIndex: 1n, member: son.publicKey }),
    multisig.instructions.configTransactionExecute({ multisigPda: msPda, transactionIndex: 1n, member: son.publicKey, rentPayer: son.publicKey, spendingLimits: [spendingLimit] }),
  ], [son]), "spending limit");
});

test("only a voting member of the smart account can create its guard", async () => {
  refused(await send([initGuardIx(attacker, msPda, attacker.publicKey, MAX_PER_CALL)], [attacker]), /NotSmartAccountOwner/, "attacker init");
  ok(await send([initGuardIx(son, msPda, server.publicKey, MAX_PER_CALL)], [son]), "son init");
  refused(await send([initGuardIx(son, msPda, server.publicKey, MAX_PER_CALL)], [son]), /already in use/, "second init");
});

test("a non Squads account cannot pose as the smart account", async () => {
  const fake = Keypair.generate();
  ok(await send([SystemProgram.createAccount({ fromPubkey: attacker.publicKey, newAccountPubkey: fake.publicKey, lamports: await conn.getMinimumBalanceForRentExemption(200), space: 200, programId: SystemProgram.programId })], [attacker, fake]), "fake account");
  refused(await send([initGuardIx(attacker, fake.publicKey, attacker.publicKey, MAX_PER_CALL)], [attacker]), /NotSquadsMultisig/, "fake multisig");
});

test("the server pays an approved agent; intent records the call", async () => {
  const before = await tokenBalance(ataA);
  ok(await send([payIx(server.publicKey, callId(1), 20_000_000n, agentA.publicKey)], [server]), "pay 20");
  assert.equal(await tokenBalance(ataA) - before, 20_000_000n);
  const acc = await conn.getAccountInfo(intentPda(callId(1)));
  assert.ok(acc, "intent exists");
  const d = acc!.data;
  // disc 8 | guard 32 | call_id 16 | destination 32 | mint 32 | amount 8 | naira_cash 8 | naira_fee 8
  assert.ok(new PublicKey(d.subarray(56, 88)).equals(agentA.publicKey));
  assert.equal(d.readBigUInt64LE(120), 20_000_000n);
  assert.equal(d.readBigUInt64LE(128), 20_000n);
  assert.equal(d.readBigUInt64LE(136), 200n);
});

test("the same call can never pay twice", async () => {
  refused(await send([payIx(server.publicKey, callId(1), 1_000_000n, agentA.publicKey)], [server]), /already in use/, "replay call 1");
});

test("an agent the son did not approve is refused by Squads", async () => {
  refused(await send([payIx(server.publicKey, callId(2), 1_000_000n, agentB.publicKey)], [server]), /InvalidDestination/, "agent B");
  refused(await send([payIx(server.publicKey, callId(3), 1_000_000n, attacker.publicKey)], [server]), /InvalidDestination/, "attacker dest");
  assert.equal(await conn.getAccountInfo(intentPda(callId(2))), null, "failed pay leaves no intent");
});

test("above the per call maximum is refused by sayso", async () => {
  refused(await send([payIx(server.publicKey, callId(4), MAX_PER_CALL + 1n, agentA.publicKey)], [server]), /AboveMaxPerCall/, "over max");
});

test("above the daily cap is refused by Squads, and Sayso counts the day too", async () => {
  // 20 already spent today; 15 more = 35 > 30
  refused(await send([payIx(server.publicKey, callId(5), 15_000_000n, agentA.publicKey)], [server]), /SpendingLimitExceeded/, "over cap");
  const d = (await conn.getAccountInfo(daily()))!.data;
  // disc 8 | guard 32 | day 8 | spent 8
  assert.equal(d.readBigUInt64LE(48), 20_000_000n, "daily total counts the first payment");
});

test("a made up account cannot pose as the spending limit to raise the cap", async () => {
  const fake = Keypair.generate();
  ok(await send([SystemProgram.createAccount({ fromPubkey: attacker.publicKey, newAccountPubkey: fake.publicKey, lamports: await conn.getMinimumBalanceForRentExemption(200), space: 200, programId: SystemProgram.programId })], [attacker, fake]), "fake limit");
  limitOverride = fake.publicKey;
  try {
    refused(await send([payIx(server.publicKey, callId(9), 1_000_000n, agentA.publicKey)], [server]), /NotSpendingLimit|AccountOwnedByWrongProgram|AccountDiscriminatorMismatch|AccountNotInitialized/, "fake limit");
  } finally { limitOverride = null; }
});

test("a key that is not the guard's server cannot pay", async () => {
  refused(await send([payIx(attacker.publicKey, callId(6), 1_000_000n, agentA.publicKey)], [attacker]), /NotGuardServer/, "attacker pay");
});

test("the server has no Squads power of its own", async () => {
  const msg = new TransactionMessage({
    payerKey: vault, recentBlockhash: (await conn.getLatestBlockhash()).blockhash,
    instructions: [createTransferInstruction(vaultAta, ataX, vault, 80_000_000n)],
  });
  refused(await send([multisig.instructions.vaultTransactionCreate({
    multisigPda: msPda, transactionIndex: 2n, creator: server.publicKey, vaultIndex: 0, ephemeralSigners: 0, transactionMessage: msg,
  })], [server]), /NotAMember/, "server drains vault");
  refused(await send([multisig.instructions.configTransactionCreate({
    multisigPda: msPda, transactionIndex: 2n, creator: server.publicKey,
    actions: [{ __kind: "AddMember", newMember: { key: server.publicKey, permissions: Permissions.all() } }],
  })], [server]), /NotAMember/, "server adds itself");
});

test("only the son can pause or swap the server; pause stops payments", async () => {
  refused(await send([updateGuardIx(attacker, { paused: true })], [attacker]), /NotGuardOwner/, "attacker pause");
  refused(await send([updateGuardIx(server, { server: attacker.publicKey })], [server]), /NotGuardOwner/, "server swaps itself");
  ok(await send([updateGuardIx(son, { paused: true })], [son]), "son pauses");
  refused(await send([payIx(server.publicKey, callId(7), 1_000_000n, agentA.publicKey)], [server]), /Paused/, "pay while paused");
  ok(await send([updateGuardIx(son, { paused: false })], [son]), "son unpauses");
  ok(await send([payIx(server.publicKey, callId(8), 10_000_000n, agentA.publicKey)], [server]), "pay 10 up to cap");
});

test("receipts close only after the retention period, only by the server, rent back to the server", async () => {
  // callId(8) was paid a moment ago; the test build keeps receipts 5 seconds
  refused(await send([closeIntentIx(server.publicKey, callId(8))], [server]), /TooEarlyToClose/, "close too early");
  await new Promise((r) => setTimeout(r, 6500));
  refused(await send([closeIntentIx(attacker.publicKey, callId(8))], [attacker]), /NotGuardServer/, "attacker closes");
  const rent = (await conn.getAccountInfo(intentPda(callId(8))))!.lamports;
  const before = await conn.getBalance(server.publicKey);
  ok(await send([closeIntentIx(server.publicKey, callId(8))], [server]), "server closes");
  assert.equal(await conn.getAccountInfo(intentPda(callId(8))), null, "receipt closed");
  const gained = (await conn.getBalance(server.publicKey)) - before;
  assert.ok(gained > rent - 10_000 && gained <= rent, `server got the rent back (${gained} of ${rent})`);
});

test("approving a new agent replaces the Squads limit but not Sayso's daily total", async () => {
  // the son approves agent B: add a new limit with A and B, remove the old one
  const slKey = Keypair.generate().publicKey;
  const newLimit = multisig.getSpendingLimitPda({ multisigPda: msPda, createKey: slKey })[0];
  const idx = BigInt((await multisig.accounts.Multisig.fromAccountAddress(conn, msPda)).transactionIndex.toString()) + 1n;
  ok(await send([
    multisig.instructions.configTransactionCreate({
      multisigPda: msPda, transactionIndex: idx, creator: son.publicKey,
      actions: [
        { __kind: "AddSpendingLimit", createKey: slKey, vaultIndex: 0, mint, amount: CAP, period: multisig.types.Period.Day, members: [member], destinations: [agentA.publicKey, agentB.publicKey] },
        { __kind: "RemoveSpendingLimit", spendingLimit },
      ],
    }),
    multisig.instructions.proposalCreate({ multisigPda: msPda, transactionIndex: idx, creator: son.publicKey }),
    multisig.instructions.proposalApprove({ multisigPda: msPda, transactionIndex: idx, member: son.publicKey }),
    multisig.instructions.configTransactionExecute({ multisigPda: msPda, transactionIndex: idx, member: son.publicKey, rentPayer: son.publicKey, spendingLimits: [newLimit, spendingLimit] }),
  ], [son]), "son approves agent B");
  spendingLimit = newLimit;
  // Squads' new limit has a fresh 30 for today, but 30 was already paid today
  refused(await send([payIx(server.publicKey, callId(10), 5_000_000n, agentB.publicKey)], [server]), /AboveDailyTotal/, "spend again after approval");
});

test("money adds up: vault lost exactly what agent A received, nobody else got anything", async () => {
  assert.equal(await tokenBalance(ataA), 30_000_000n);
  assert.equal(await tokenBalance(vaultAta), 70_000_000n);
  assert.equal(await tokenBalance(ataB), 0n);
  assert.equal(await tokenBalance(ataX), 0n);
});
