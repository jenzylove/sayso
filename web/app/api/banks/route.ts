import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { banks } from "@/lib/server/paj";
export const runtime = "nodejs";
export async function GET() {
  try { return NextResponse.json({ ok: true, banks: await banks() }); }
  catch (e) { return NextResponse.json({ ok: false, error: { code: "paj_unavailable", message: safeMessage(e) } }, { status: 502 }); }
}
