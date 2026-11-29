import {
  ComputeBudgetProgram, Connection, Keypair, PublicKey, Transaction, TransactionInstruction, sendAndConfirmTransaction,
} from "@solana/web3.js";
import { createAssociatedTokenAccountIdempotentInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import * as multisig from "@sqds/multisig";
import BN from "bn.js";
import { guardPda, memberPda } from "./pdas";
import { initGuardIx } from "./ix";

const { Permissions } = multisig.types;

async function send(conn: Connection, ixs: TransactionInstruction[], signers: Keypair[]): Promise<string> {
  const tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }), ...ixs);
  return sendAndConfirmTransaction(conn, tx, signers, { commitment: "confirmed" });
}

async function nextIndex(conn: Connection, ms: PublicKey): Promise<bigint> {
  const acc = await multisig.accounts.Multisig.fromAccountAddress(conn, ms, "confirmed");
  return BigInt(acc.transactionIndex.toString()) + 1n;
}

/** Create, approve and execute a config transaction signed only by the son (threshold 1). */
async function runConfig(
  conn: Connection, son: Keypair, ms: PublicKey, actions: multisig.types.ConfigAction[], spendingLimits: PublicKey[],
): Promise<string> {
  const idx = await nextIndex(conn, ms);
  return send(conn, [
    multisig.instructions.configTransactionCreate({ multisigPda: ms, transactionIndex: idx, creator: son.publicKey, actions }),
    multisig.instructions.proposalCreate({ multisigPda: ms, transactionIndex: idx, creator: son.publicKey }),
    multisig.instructions.proposalApprove({ multisigPda: ms, transactionIndex: idx, member: son.publicKey }),
    multisig.instructions.configTransactionExecute({
      multisigPda: ms, transactionIndex: idx, member: son.publicKey, rentPayer: son.publicKey, spendingLimits,
    }),
  ], [son]);
}

function addLimitAction(createKey: PublicKey, mint: PublicKey, dailyCap: bigint, member: PublicKey, agents: PublicKey[]): multisig.types.ConfigAction {
  return {
    __kind: "AddSpendingLimit", createKey, vaultIndex: 0, mint, amount: new BN(dailyCap.toString()),
    period: multisig.types.Period.Day, members: [member], destinations: agents,
  };
}

export type FamilyAccount = { multisig: PublicKey; vault: PublicKey; guard: PublicKey; member: PublicKey; spendingLimit: PublicKey; txs: string[] };

/** SPEC setup steps 1 to 4. The son pays and signs everything. */
export async function createFamilyAccount(p: {
  conn: Connection; son: Keypair; serverPubkey: PublicKey; mint: PublicKey; dailyCap: bigint; maxPerCall: bigint; agents: PublicKey[];
}): Promise<FamilyAccount> {
  const { conn, son, mint } = p;
  if (p.agents.length === 0) throw new Error("Approve at least one agent");
  const createKey = Keypair.generate();
  const ms = multisig.getMultisigPda({ createKey: createKey.publicKey })[0];
  const vault = multisig.getVaultPda({ multisigPda: ms, index: 0 })[0];
  const programConfig = await multisig.accounts.ProgramConfig.fromAccountAddress(conn, multisig.getProgramConfigPda({})[0], "confirmed");
  const vaultAta = getAssociatedTokenAddressSync(mint, vault, true);

  // Steps 1 to 3: smart account, vault token account, guard
  const tx1 = await send(conn, [
    multisig.instructions.multisigCreateV2({
      treasury: programConfig.treasury, createKey: createKey.publicKey, creator: son.publicKey, multisigPda: ms,
      configAuthority: null, threshold: 1, timeLock: 0, rentCollector: null,
      members: [{ key: son.publicKey, permissions: Permissions.all() }],
    }),
    createAssociatedTokenAccountIdempotentInstruction(son.publicKey, vaultAta, vault, mint),
    initGuardIx({ owner: son.publicKey, multisig: ms, server: p.serverPubkey, maxPerCall: p.maxPerCall }),
  ], [son, createKey]);

  // Step 4: spending limit whose only member is the sayso member PDA
  const member = memberPda(ms);
  const slKey = Keypair.generate().publicKey;
  const spendingLimit = multisig.getSpendingLimitPda({ multisigPda: ms, createKey: slKey })[0];
  const tx2 = await runConfig(conn, son, ms, [addLimitAction(slKey, mint, p.dailyCap, member, p.agents)], [spendingLimit]);

  return { multisig: ms, vault, guard: guardPda(ms), member, spendingLimit, txs: [tx1, tx2] };
}

/**
 * SPEC step 5: remove the old spending limit and add a new one with the full agent list,
 * in one config transaction. Squads restarts its own counter with the new limit, but the
 * Sayso program keeps its own total for the day against the same cap, so the cap still holds.
 */
export async function approveAgents(p: {
  conn: Connection; son: Keypair; multisig: PublicKey; oldSpendingLimit: PublicKey; mint: PublicKey; dailyCap: bigint; agents: PublicKey[];
}): Promise<{ spendingLimit: PublicKey; tx: string }> {
  if (p.agents.length === 0) throw new Error("Approve at least one agent");
  const slKey = Keypair.generate().publicKey;
  const spendingLimit = multisig.getSpendingLimitPda({ multisigPda: p.multisig, createKey: slKey })[0];
  // Order matters: Squads fails with UnbalancedInstruction when the remove comes before the add,
  // so add the new limit first, then remove the old one (found by simulating both orders on devnet).
  const tx = await runConfig(p.conn, p.son, p.multisig, [
    addLimitAction(slKey, p.mint, p.dailyCap, memberPda(p.multisig), p.agents),
    { __kind: "RemoveSpendingLimit", spendingLimit: p.oldSpendingLimit },
  ], [spendingLimit, p.oldSpendingLimit]);
  return { spendingLimit, tx };
}
