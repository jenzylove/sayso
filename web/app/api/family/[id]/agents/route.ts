import { requireSon } from "@/lib/server/access";
import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { approveAgentForFamily } from "@/lib/server/family";
import { ToolError } from "@/lib/server/tools";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as { agentCode?: string };
  try { await requireSon(req, id); return NextResponse.json({ ok: true, ...(await approveAgentForFamily(id, String(b.agentCode ?? ""))) }); }
  catch (e) { return NextResponse.json({ ok: false, error: { code: e instanceof ToolError ? e.code : "server_error", message: safeMessage(e) } }, { status: 400 }); }
}
