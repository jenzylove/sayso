import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { getAgentByCode } from "@/lib/db/repo";
import { getNetwork, explorerAddress } from "@/lib/solana/constants";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(_req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  try {
    const a = await getAgentByCode(code.toUpperCase(), getNetwork());
    if (!a) return NextResponse.json({ ok: false, error: { code: "unknown_agent", message: "No agent with that code" } }, { status: 404 });
    return NextResponse.json({ ok: true, agent: { code: a.code, displayName: a.display_name, accountName: a.account_name, bankName: a.bank_name, accountLast4: a.account_last4, feeNaira: String(a.fee_naira), payoutAddress: a.payout_address, walletUrl: explorerAddress(a.payout_address), network: a.network } });
  } catch (e) { return NextResponse.json({ ok: false, error: { code: "server_error", message: safeMessage(e) } }, { status: 500 }); }
}
