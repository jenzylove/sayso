import "server-only";
import { createHash } from "crypto";
import { db } from "@/lib/db/client";
import { ToolError } from "./tools";

/** Hashed caller IP (never stored raw). */
export function callerKey(req: Request): string {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`sayso:${ip}`).digest("hex").slice(0, 24);
}

/**
 * Fixed window limits backed by the events table, so they hold across serverless instances.
 * Throws a ToolError("rate_limited") when the caller or everyone together is over the limit.
 */
export async function limit(req: Request, bucket: string, perCaller: number, overall: number, windowMinutes = 60) {
  const who = callerKey(req);
  const since = new Date(Date.now() - windowMinutes * 60_000).toISOString();
  const kind = `rl:${bucket}`;
  const [mine, all] = await Promise.all([
    db().from("events").select("id", { count: "exact", head: true }).eq("kind", kind).eq("data->>who", who).gte("created_at", since),
    db().from("events").select("id", { count: "exact", head: true }).eq("kind", kind).gte("created_at", since),
  ]);
  if (mine.error || all.error) throw new Error(`rate limit check failed: ${(mine.error ?? all.error)!.message}`);
  if ((mine.count ?? 0) >= perCaller) throw new ToolError("rate_limited", `Too many tries from you. Please wait up to ${windowMinutes} minutes.`);
  if ((all.count ?? 0) >= overall) throw new ToolError("rate_limited", "The demo is busy right now. Please try again in a little while.");
  const { error } = await db().from("events").insert({ family_id: null, kind, data: { who } });
  if (error) throw new Error(`rate limit record failed: ${error.message}`);
}
