import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { getAgentByCode, listRecentPayoutsForAgent } from "@/lib/db/repo";
import { getNetwork, explorerTx } from "@/lib/solana/constants";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  try {
    const a = await getAgentByCode(code.toUpperCase(), getNetwork());
    if (!a) return NextResponse.json({ ok: false, error: { code: "unknown_agent", message: "No agent with that code" } }, { status: 404 });
    const rows = await listRecentPayoutsForAgent(a.id, 60 * 24);
    return NextResponse.json({ ok: true, payments: rows.filter((p) => p.status === "confirmed").map((p) => ({ callId: p.call_id, nairaCash: String(p.naira_cash), nairaFee: String(p.naira_fee), usdc: String(p.usdc_amount), txSig: p.tx_sig, explorerUrl: p.tx_sig ? explorerTx(p.tx_sig) : null, confirmedAt: p.confirmed_at ?? p.created_at })) });
  } catch (e) { return NextResponse.json({ ok: false, error: { code: "server_error", message: safeMessage(e) } }, { status: 500 }); }
}
