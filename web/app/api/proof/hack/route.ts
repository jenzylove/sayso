import { requireSon } from "@/lib/server/access";
import { handler } from "@/lib/server/http";
import { runAttack, type Attack } from "@/lib/server/hack";
import { limit } from "@/lib/server/limit";
export const runtime = "nodejs";
export const maxDuration = 60;
export const POST = handler<{ familyId: string; attack: Attack }>(async (b, req) => (await requireSon(req, String(b.familyId ?? "")), await limit(req, "hack", 30, 300), runAttack(String(b.familyId ?? ""), b.attack)));
