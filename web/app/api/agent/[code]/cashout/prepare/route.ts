import { NextResponse } from "next/server";
import { prepareCashout } from "@/lib/server/cashout";
import { ToolError } from "@/lib/server/tools";
export const runtime = "nodejs";
export async function POST(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as { nairaAmount?: number };
  try { return NextResponse.json({ ok: true, ...(await prepareCashout(code, Number(b.nairaAmount))) }); }
  catch (e) { return NextResponse.json({ ok: false, error: { code: e instanceof ToolError ? e.code : "server_error", message: e instanceof Error ? e.message : String(e) } }, { status: 400 }); }
}
