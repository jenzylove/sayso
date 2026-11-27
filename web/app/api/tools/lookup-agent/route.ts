import { handler } from "@/lib/server/http";
import { lookupAgent } from "@/lib/server/tools";
export const runtime = "nodejs";
export const POST = handler<{ call_id: string; agent_code: string }>((b) => lookupAgent(b.call_id, b.agent_code), { tool: true });
