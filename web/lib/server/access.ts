import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { db } from "@/lib/db/client";
import { ToolError } from "./tools";

export const hashToken = (t: string) => createHash("sha256").update(`sayso-token:${t}`).digest("hex");
export function newToken() {
  const token = randomBytes(32).toString("hex");
  return { token, hash: hashToken(token) };
}

/** Throws unless the request carries the son's token for this family (header x-son-token). */
export async function requireSon(req: Request, familyId: string) {
  const given = req.headers.get("x-son-token") ?? "";
  if (!/^[0-9a-f]{64}$/.test(given)) throw new ToolError("son_only", "Only her son can open this.");
  const { data, error } = await db().from("families").select("son_token_hash").eq("id", familyId).maybeSingle();
  if (error || !data?.son_token_hash) throw new ToolError("son_only", "Only her son can open this.");
  const a = Buffer.from(hashToken(given)), b = Buffer.from(String(data.son_token_hash));
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new ToolError("son_only", "Only her son can open this.");
}

/** Mum's call link: the token resolves to her family id, or throws. */
export async function familyIdForCallToken(token: string): Promise<string> {
  if (!/^[0-9a-f]{64}$/.test(String(token ?? ""))) throw new ToolError("bad_link", "This call link is not valid.");
  const { data, error } = await db().from("families").select("id").eq("call_token_hash", hashToken(token)).maybeSingle();
  if (error || !data) throw new ToolError("bad_link", "This call link is not valid.");
  return data.id as string;
}

export async function issueTokens(familyId: string) {
  const son = newToken(), call = newToken();
  const { error } = await db().from("families").update({ son_token_hash: son.hash, call_token_hash: call.hash }).eq("id", familyId);
  if (error) throw new Error(`saving access tokens: ${error.message}`);
  return { sonToken: son.token, callToken: call.token };
}
