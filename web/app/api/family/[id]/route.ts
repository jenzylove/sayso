import { ToolError } from "@/lib/server/tools";
import { requireSon } from "@/lib/server/access";
import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { getFamilyChain } from "@/lib/server/store";
import { listAgentsForFamily, listPayouts } from "@/lib/db/repo";
import { vaultBalance, readGuard } from "@/lib/solana/read";
import { explorerAddress, explorerTx, getNetwork } from "@/lib/solana/constants";
import { conn } from "@/lib/server/env";
import { offrampRate } from "@/lib/server/paj";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    await requireSon(req, id);
    const f = await getFamilyChain(id);
    if (!f) return NextResponse.json({ ok: false, error: { code: "unknown_family", message: "No such family" } }, { status: 404 });
    const [usdc, guard, agents, payouts, rate] = await Promise.all([
      vaultBalance(conn(), new PublicKey(f.vault), new PublicKey(f.mint)),
      readGuard(conn(), new PublicKey(f.multisig)),
      listAgentsForFamily(f.id),
      listPayouts(f.id, 20),
      offrampRate().catch(() => null),
    ]);
    const net = getNetwork();
    return NextResponse.json({
      ok: true,
      family: { id: f.id, mumName: f.mum_name, sonName: f.son_name, network: f.network, locked: f.locked, dailyCap: f.daily_cap, maxPerCall: f.max_per_call },
      chain: {
        multisig: f.multisig, vault: f.vault, spendingLimit: f.spending_limit, mint: f.mint,
        multisigUrl: explorerAddress(f.multisig, net), vaultUrl: explorerAddress(f.vault, net),
        guard: guard ? { paused: guard.paused, payouts: guard.payouts.toString(), maxPerCall: guard.maxPerCall.toString() } : null,
      },
      balance: { usdc: usdc.toString(), nairaPerUsdc: rate, nairaEstimate: rate ? String(Math.floor((Number(usdc) / 1e6) * rate)) : null },
      agents: agents.map((a) => ({ code: a.code, displayName: a.display_name, accountName: a.account_name, bankName: a.bank_name, status: a.status, payoutAddress: a.payout_address })),
      payouts: payouts.map((p) => ({ callId: p.call_id, nairaCash: String(p.naira_cash), nairaFee: String(p.naira_fee), usdc: String(p.usdc_amount), status: p.status, txSig: p.tx_sig, explorerUrl: p.tx_sig ? explorerTx(p.tx_sig, net) : null, at: p.created_at })),
    });
  } catch (e) {
    return NextResponse.json({ ok: false, error: { code: e instanceof ToolError ? e.code : "server_error", message: safeMessage(e) } }, { status: e instanceof ToolError ? 403 : 500 });
  }
}
