import { requireSon } from "@/lib/server/access";
import { ToolError } from "@/lib/server/tools";
import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { updateGuardIx } from "@/lib/solana/ix";
import { getFamilyChain } from "@/lib/server/store";
import { conn } from "@/lib/server/env";
import { explorerTx, getNetwork } from "@/lib/solana/constants";
export const runtime = "nodejs";
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as { paused?: boolean };
  try {
    await requireSon(req, id);
    const f = await getFamilyChain(id);
    if (!f) throw new ToolError("unknown_family", "No such family.");
    if (!f.demo_son_secret) throw new ToolError("son_signs", "On mainnet the son pauses from his own wallet.");
    const son = Keypair.fromSecretKey(bs58.decode(f.demo_son_secret));
    const sig = await sendAndConfirmTransaction(conn(), new Transaction().add(updateGuardIx({ owner: son.publicKey, multisig: new PublicKey(f.multisig), paused: !!b.paused })), [son], { commitment: "confirmed" });
    return NextResponse.json({ ok: true, paused: !!b.paused, txSig: sig, explorerUrl: explorerTx(sig, getNetwork()) });
  } catch (e) { return NextResponse.json({ ok: false, error: { code: e instanceof ToolError ? e.code : "server_error", message: safeMessage(e) } }, { status: 400 }); }
}
