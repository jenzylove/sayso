import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { submitPin, ToolError } from "@/lib/server/tools";
export const runtime = "nodejs";

export async function POST(req: Request, ctx: { params: Promise<{ callId: string }> }) {
  const { callId } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { pin?: string };
  try {
    const r = await submitPin(callId, String(body.pin ?? ""));
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    const code = e instanceof ToolError ? e.code : "server_error";
    return NextResponse.json({ ok: false, error: { code, message: safeMessage(e) } }, { status: 400 });
  }
}
