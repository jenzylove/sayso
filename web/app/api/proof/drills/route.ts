import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { listDrills } from "@/lib/db/repo";
import { explorerTx } from "@/lib/solana/constants";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const d = await listDrills("devnet");
    return NextResponse.json({ ok: true, drills: d.slice(0, 100).map((x) => ({ name: x.name, expected: x.expected, actual: x.actual, passed: x.passed, txSig: x.tx_sig, explorerUrl: x.tx_sig ? explorerTx(x.tx_sig, "devnet") : null, at: x.ran_at })) });
  } catch (e) { return NextResponse.json({ ok: false, error: { code: "server_error", message: safeMessage(e) } }, { status: 500 }); }
}
