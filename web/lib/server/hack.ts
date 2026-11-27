import "server-only";
import { Keypair, PublicKey, Transaction, TransactionMessage, ComputeBudgetProgram } from "@solana/web3.js";
import { createTransferInstruction, getAssociatedTokenAddressSync } from "@solana/spl-token";
import * as multisig from "@sqds/multisig";
import { payUnchecked, classifyError } from "@/lib/solana/pay";
import { callIdBytes, newCallId } from "@/lib/core/callId";
import { explorerTx, getNetwork } from "@/lib/solana/constants";
import { getAgentByCode, recordDrill } from "@/lib/db/repo";
import { db } from "@/lib/db/client";
import { conn, serverKey } from "./env";
import { ToolError } from "./tools";
import { getFamilyChain } from "./store";

export const UNAPPROVED_AGENT_CODE = "BAYO";
export type Attack = "attacker_address" | "over_limit" | "replay" | "unapproved_agent" | "drain_vault";

const EXPECT: Record<Attack, { name: string; expected: string }> = {
  attacker_address: { name: "Server sends her money to an attacker", expected: "InvalidDestination" },
  over_limit: { name: "Server takes more than her son allows in one payment", expected: "AboveMaxPerCall" },
  replay: { name: "Server pays the same call twice", expected: "AlreadyPaid" },
  unapproved_agent: { name: "Server pays an agent her son never approved", expected: "InvalidDestination" },
  drain_vault: { name: "Server tries to move the whole vault through Squads directly", expected: "NotAMember" },
};

async function sendUnchecked(tx: Transaction, signers: Keypair[]) {
  const c = conn();
  const { blockhash, lastValidBlockHeight } = await c.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = signers[0].publicKey;
  tx.sign(...signers);
  const sig = await c.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  for (;;) {
    const st = (await c.getSignatureStatuses([sig])).value[0];
    if (st && (st.err || st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) break;
    if ((await c.getBlockHeight("confirmed")) > lastValidBlockHeight) throw new Error("attack transaction expired");
    await new Promise((r) => setTimeout(r, 500));
  }
  let logs: string[] = [];
  for (let i = 0; i < 10 && !logs.length; i++) {
    const t = await c.getTransaction(sig, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
    logs = t?.meta?.logMessages ?? [];
    if (t && !t.meta?.err) return { sig, refused: false, logs };
    if (!logs.length) await new Promise((r) => setTimeout(r, 600));
  }
  return { sig, refused: true, logs };
}

/** Runs one theft attempt with the real server key. Every attempt lands on chain; Solana must refuse it. */
export async function runAttack(familyId: string, attack: Attack) {
  const fam = await getFamilyChain(familyId);
  if (!fam) throw new ToolError("unknown_family", "No family with that id.");
  if (fam.network !== "devnet") throw new ToolError("devnet_only", "Attacks run on devnet demo families only.");
  if (!EXPECT[attack]) throw new ToolError("bad_attack", "Unknown attack.");
  if (!fam.spending_limit) throw new ToolError("no_limit", "No spending limit on chain.");
  const family = { multisig: new PublicKey(fam.multisig), vault: new PublicKey(fam.vault), spendingLimit: new PublicKey(fam.spending_limit), mint: new PublicKey(fam.mint) };
  const server = serverKey();
  let sig: string | undefined;
  let refused = false;
  let error = "";

  if (attack === "drain_vault") {
    const vaultAta = getAssociatedTokenAddressSync(family.mint, family.vault, true);
    const thief = Keypair.generate().publicKey;
    const msg = new TransactionMessage({
      payerKey: family.vault, recentBlockhash: (await conn().getLatestBlockhash()).blockhash,
      instructions: [createTransferInstruction(vaultAta, getAssociatedTokenAddressSync(family.mint, thief), family.vault, 1n)],
    });
    const ms = await multisig.accounts.Multisig.fromAccountAddress(conn(), family.multisig, "confirmed");
    const ix = multisig.instructions.vaultTransactionCreate({
      multisigPda: family.multisig, transactionIndex: BigInt(ms.transactionIndex.toString()) + 1n, creator: server.publicKey,
      vaultIndex: 0, ephemeralSigners: 0, transactionMessage: msg,
    });
    const r = await sendUnchecked(new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 200_000 }), ix), [server]);
    sig = r.sig; refused = r.refused;
    error = r.logs.join("\n").match(/Error Code: (\w+)/)?.[1] ?? (refused ? "Unknown" : "");
  } else {
    let destination: PublicKey;
    let callId = newCallId();
    let amount = 1_000_000n;
    if (attack === "attacker_address") destination = Keypair.generate().publicKey;
    else if (attack === "unapproved_agent") {
      const bayo = await getAgentByCode(UNAPPROVED_AGENT_CODE, "devnet");
      if (!bayo) throw new ToolError("no_demo_agent", "The unapproved demo agent is not set up.");
      destination = new PublicKey(bayo.payout_address);
    } else {
      const musa = await getAgentByCode("MUSA", "devnet");
      if (!musa) throw new ToolError("no_demo_agent", "The demo agent is not set up.");
      destination = new PublicKey(musa.payout_address);
      if (attack === "over_limit") amount = BigInt(fam.max_per_call) * 10n;
      if (attack === "replay") {
        const { data } = await db().from("payouts").select("call_id").eq("family_id", fam.id).eq("status", "confirmed")
          .order("created_at", { ascending: false }).limit(1).maybeSingle();
        const last = (data as { call_id?: string } | null)?.call_id;
        if (!last) throw new ToolError("no_payment_yet", "Make one real payment first (call as mum), then try to replay it.");
        callId = last;
      }
    }
    const r = await payUnchecked({ conn: conn(), server, family, callId: callIdBytes(callId), amount, naira_cash: 1n, naira_fee: 0n, destination });
    sig = r.sig;
    refused = !r.ok;
    error = r.ok ? "" : r.error.code !== "Unknown" ? r.error.code : classifyError(r.error.logs.join("\n"));
  }

  const e = EXPECT[attack];
  const passed = refused && error === e.expected;
  await recordDrill({ name: e.name, expected: `refused: ${e.expected}`, actual: refused ? `refused: ${error}` : "WENT THROUGH", passed, txSig: sig ?? null, network: "devnet" }).catch(() => undefined);
  return { attack, name: e.name, refused, error, expected: e.expected, passed, txSig: sig ?? null, explorerUrl: sig ? explorerTx(sig, getNetwork()) : null };
}
