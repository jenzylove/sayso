import { handler } from "@/lib/server/http";
import { createDemoFamily } from "@/lib/server/family";
export const runtime = "nodejs";
export const maxDuration = 60;
export const POST = handler<{ mumName?: string; sonName?: string; pin: string }>((b) => createDemoFamily({ mumName: b.mumName, sonName: b.sonName, pin: String(b.pin ?? "") }));
