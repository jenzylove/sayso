import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { prepareCashout } from "@/lib/server/cashout";
import { ToolError } from "@/lib/server/tools";
import { limit } from "@/lib/server/limit";
export const runtime = "nodejs";
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  try { await limit(req, "cashout", 30, 400); return NextResponse.json({ ok: true, ...(await prepareCashout(code)) }); }
  catch (e) { return NextResponse.json({ ok: false, error: { code: e instanceof ToolError ? e.code : "server_error", message: safeMessage(e) } }, { status: 400 }); }
}
