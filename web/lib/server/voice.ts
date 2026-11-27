import "server-only";
import { elevenAgentId, elevenKey } from "./env";

/** A short lived ElevenLabs conversation token for a browser WebRTC call to the Sayso agent. */
export async function conversationToken(): Promise<string> {
  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=${encodeURIComponent(elevenAgentId())}`, {
    headers: { "xi-api-key": elevenKey() },
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { token?: string; detail?: unknown };
  if (!res.ok || !body.token) throw new Error(`ElevenLabs token ${res.status}: ${JSON.stringify(body.detail ?? body).slice(0, 200)}`);
  return body.token;
}
