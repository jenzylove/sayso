import { NextResponse } from "next/server";
import { prepareSonTx } from "@/lib/server/sonTx";
import { requireSon } from "@/lib/server/access";
import { ToolError } from "@/lib/server/tools";
import { safeMessage } from "@/lib/server/http";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as Parameters<typeof prepareSonTx>[1];
  try {
    await requireSon(req, id);
    return NextResponse.json({ ok: true, ...(await prepareSonTx(id, b)) });
  } catch (e) {
    return NextResponse.json({ ok: false, error: { code: e instanceof ToolError ? e.code : "server_error", message: safeMessage(e) } }, { status: 400 });
  }
}
