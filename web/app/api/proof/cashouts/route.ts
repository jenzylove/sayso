import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { explorerTx } from "@/lib/solana/constants";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Real mainnet cash outs, read from the events recorded when an agent's cash out is sent.
export async function GET() {
  try {
    const { data, error } = await db().from("events").select("data, created_at").eq("kind", "cashout").order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error(error.message);
    const cashouts = (data ?? []).map((r) => {
      const d = r.data as { agent_code?: string; order_id?: string; tx_sig?: string; usdc?: string; status?: string };
      return { agentName: d.agent_code ?? null, offrampRef: d.order_id ?? null, txSig: d.tx_sig ?? null, explorerUrl: d.tx_sig ? explorerTx(d.tx_sig, "mainnet") : null, usdc: d.usdc ?? null, status: d.status ?? null, nairaCash: null, nairaFee: null, secondsToAlert: null, at: r.created_at };
    });
    return NextResponse.json({ ok: true, cashouts });
  } catch (e) {
    return NextResponse.json({ ok: false, error: { code: "server_error", message: safeMessage(e) } }, { status: 500 });
  }
}
