import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { submitCashout } from "@/lib/server/cashout";
import { ToolError } from "@/lib/server/tools";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as { orderId?: string; tx?: string; transaction?: string };
  try { return NextResponse.json({ ok: true, ...(await submitCashout(code, String(b.orderId ?? ""), String(b.tx ?? b.transaction ?? ""))) }); }
  catch (e) { return NextResponse.json({ ok: false, error: { code: e instanceof ToolError ? e.code : "server_error", message: safeMessage(e) } }, { status: 400 }); }
}
