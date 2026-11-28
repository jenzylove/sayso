import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { getCall } from "@/lib/server/store";
import { getPayoutByCall } from "@/lib/db/repo";
import { explorerTx, getNetwork } from "@/lib/solana/constants";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ callId: string }> }) {
  const { callId } = await ctx.params;
  try {
    const call = await getCall(callId);
    if (!call) return NextResponse.json({ ok: false, error: { code: "unknown_call", message: "No such call" } }, { status: 404 });
    const p = await getPayoutByCall(callId);
    return NextResponse.json({
      ok: true,
      status: call.outcome ?? (call.quote ? (call.pin_ok ? "pin_ok" : "quoted") : "talking"),
      pinOk: call.pin_ok,
      quote: call.quote,
      payout: p ? { status: p.status, txSig: p.tx_sig, explorerUrl: p.tx_sig ? explorerTx(p.tx_sig, getNetwork()) : null, error: p.error } : null,
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: { code: "server_error", message: safeMessage(e) } }, { status: 500 });
  }
}
