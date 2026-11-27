import { handler } from "@/lib/server/http";
import { runAttack, type Attack } from "@/lib/server/hack";
export const runtime = "nodejs";
export const maxDuration = 60;
export const POST = handler<{ familyId: string; attack: Attack }>((b) => runAttack(String(b.familyId ?? ""), b.attack));
