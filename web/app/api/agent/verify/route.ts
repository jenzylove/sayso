import { handler } from "@/lib/server/http";
import { verifyBankCheck } from "@/lib/server/bankcheck";
import { limit } from "@/lib/server/limit";
export const runtime = "nodejs";
export const POST = handler<{ code: string; amount: number }>(async (b, req) => (await limit(req, "verify", 15, 300), verifyBankCheck(String(b.code ?? ""), Number(b.amount))));
