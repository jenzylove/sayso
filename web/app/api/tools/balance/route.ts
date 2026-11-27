import { handler } from "@/lib/server/http";
import { balanceTool } from "@/lib/server/tools";
export const runtime = "nodejs";
export const POST = handler<{ call_id: string }>((b) => balanceTool(b.call_id), { tool: true });
