import "server-only";
import { NextResponse } from "next/server";
import { timingSafeEqual, createHash } from "crypto";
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
      const h = (x: string) => createHash("sha256").update(x).digest();
      if (!given || !timingSafeEqual(h(given), h(toolSecret()))) return err("unauthorized", "Tool secret missing or wrong", 401);
    }
    let body: T;
    try { body = (await req.json()) as T; } catch { return err("bad_json", "Body must be JSON"); }
    try {
      return ok(await fn(body, req));
    } catch (e) {
      if (e instanceof ToolError) return err(e.code, e.message, 400);
      console.error(e);
      return err("server_error", "Something went wrong on our side. Nothing was paid twice; please try again.", 500);
    }
  };
}

/** What a caller may see from an error: our own ToolError messages, never raw database or provider text. */
export function safeMessage(e: unknown): string {
  if (e instanceof ToolError) return e.message;
  console.error(e);
  return "Something went wrong on our side. Please try again.";
}
