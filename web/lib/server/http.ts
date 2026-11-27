import "server-only";
import { NextResponse } from "next/server";
import { ToolError } from "./tools";
import { toolSecret } from "./env";

export const ok = (body: Record<string, unknown>) => NextResponse.json({ ok: true, ...body });
export const err = (code: string, message: string, status = 400) =>
  NextResponse.json({ ok: false, error: { code, message } }, { status });

/** Wraps a handler: JSON body in, JSON out, errors become honest error responses. */
export function handler<T>(fn: (body: T, req: Request) => Promise<Record<string, unknown>>, opts: { tool?: boolean } = {}) {
  return async (req: Request) => {
    if (opts.tool) {
      const given = req.headers.get("x-sayso-tool-secret");
      if (!given || given !== toolSecret()) return err("unauthorized", "Tool secret missing or wrong", 401);
    }
    let body: T;
    try { body = (await req.json()) as T; } catch { return err("bad_json", "Body must be JSON"); }
    try {
      return ok(await fn(body, req));
    } catch (e) {
      if (e instanceof ToolError) return err(e.code, e.message, 400);
      console.error(e);
      return err("server_error", e instanceof Error ? e.message : String(e), 500);
    }
  };
}
