import { handler } from "@/lib/server/http";
import { payTool } from "@/lib/server/tools";
export const runtime = "nodejs";
export const maxDuration = 60;
export const POST = handler<{ call_id: string }>((b) => payTool(b.call_id), { tool: true });
