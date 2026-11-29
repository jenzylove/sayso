import { familyIdForCallToken } from "@/lib/server/access";
import { handler } from "@/lib/server/http";
import { ToolError } from "@/lib/server/tools";
import { newCallId } from "@/lib/core/callId";
import { startCall } from "@/lib/db/repo";
import { getFamilyChain } from "@/lib/server/store";
import { conversationToken } from "@/lib/server/voice";
import { elevenAgentId } from "@/lib/server/env";
import { limit } from "@/lib/server/limit";
export const runtime = "nodejs";

export const POST = handler<{ callToken: string; channel?: "web" }>(async (b, req) => {
  await limit(req, "call", 20, 200);
  const family = await getFamilyChain(await familyIdForCallToken(String(b.callToken ?? "")));
  if (!family) throw new ToolError("unknown_family", "No family with that id.");
  const callId = newCallId();
  await startCall(callId, family.id, "web");
  const token = await conversationToken();
  return {
    callId, conversationToken: token, agentId: elevenAgentId(),
    dynamicVariables: { call_id: callId, mum_name: family.mum_name, son_name: family.son_name, language: family.mum_language },
  };
});
