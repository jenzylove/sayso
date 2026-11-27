import { NextResponse } from "next/server";
import { banks } from "@/lib/server/paj";
export const runtime = "nodejs";
export async function GET() {
  try { return NextResponse.json({ ok: true, banks: await banks() }); }
  catch (e) { return NextResponse.json({ ok: false, error: { code: "paj_unavailable", message: e instanceof Error ? e.message : String(e) } }, { status: 502 }); }
}
