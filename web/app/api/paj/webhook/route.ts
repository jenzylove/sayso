import { safeMessage } from "@/lib/server/http";
import { NextResponse } from "next/server";
import { getOrder } from "@/lib/server/paj";
import { logEvent } from "@/lib/db/repo";
export const runtime = "nodejs";
// PAJ order updates. The body is not trusted: we re-read the order from PAJ and record what PAJ says.
export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { id?: string };
  if (!b.id) return NextResponse.json({ ok: false }, { status: 400 });
  try {
    const o = await getOrder(String(b.id));
    await logEvent(null, "cashout_status", { order_id: o.id, status: o.status, fiat_amount: o.fiatAmount, signature: o.signature ?? null });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: safeMessage(e) }, { status: 502 });
  }
}
