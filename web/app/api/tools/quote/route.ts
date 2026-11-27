import { handler } from "@/lib/server/http";
import { quoteTool } from "@/lib/server/tools";
export const runtime = "nodejs";
export const POST = handler<{ call_id: string; agent_code: string; cash_naira: number | string }>((b) => quoteTool(b.call_id, b.agent_code, b.cash_naira), { tool: true });
