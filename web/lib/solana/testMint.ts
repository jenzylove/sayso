import { ComputeBudgetProgram, Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import {
  MINT_SIZE, TOKEN_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction, createInitializeMint2Instruction,
  createMintToInstruction, getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { MAINNET_GENESIS_HASH, USDC_DECIMALS } from "./constants";

async function refuseMainnet(conn: Connection) {
  if ((await conn.getGenesisHash()) === MAINNET_GENESIS_HASH) throw new Error("Test mints are devnet only; refusing to run on mainnet");
}

/** Devnet only: a "test USDC" mint with 6 decimals. */
export async function createTestMint(conn: Connection, payer: Keypair, mintAuthority: PublicKey = payer.publicKey): Promise<PublicKey> {
  await refuseMainnet(conn);
  const mint = Keypair.generate();
  const tx = new Transaction().add(
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey, newAccountPubkey: mint.publicKey,
      lamports: await conn.getMinimumBalanceForRentExemption(MINT_SIZE), space: MINT_SIZE, programId: TOKEN_PROGRAM_ID,
    }),
    createInitializeMint2Instruction(mint.publicKey, USDC_DECIMALS, mintAuthority, null),
  );
  await sendAndConfirmTransaction(conn, tx, [payer, mint], { commitment: "confirmed" });
  return mint.publicKey;
}

/** Devnet only: mint test USDC to an owner's token account (created if missing). `owner` may be off curve, like a vault. */
export async function mintTestUsdc(conn: Connection, payer: Keypair, mint: PublicKey, mintAuthority: Keypair, owner: PublicKey, amount: bigint): Promise<string> {
  await refuseMainnet(conn);
  const ata = getAssociatedTokenAddressSync(mint, owner, true);
  const tx = new Transaction().add(
    ComputeBudgetProgram.setComputeUnitLimit({ units: 100_000 }),
    createAssociatedTokenAccountIdempotentInstruction(payer.publicKey, ata, owner, mint),
    createMintToInstruction(mint, ata, mintAuthority.publicKey, amount),
  );
  const signers = payer.publicKey.equals(mintAuthority.publicKey) ? [payer] : [payer, mintAuthority];
  return sendAndConfirmTransaction(conn, tx, signers, { commitment: "confirmed" });
}
