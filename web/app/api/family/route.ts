import { handler } from "@/lib/server/http";
import { createDemoFamily } from "@/lib/server/family";
import { limit } from "@/lib/server/limit";
export const runtime = "nodejs";
export const maxDuration = 60;
export const POST = handler<{ mumName?: string; sonName?: string; pin: string }>(async (b, req) => (await limit(req, "family", 20, 300), createDemoFamily({ mumName: b.mumName, sonName: b.sonName, pin: String(b.pin ?? "") })));
