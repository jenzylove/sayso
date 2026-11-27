import { randomUUID } from "node:crypto";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const newCallId = (): string => randomUUID();

/** The 16 raw bytes of a UUID: this is the on chain call_id. */
export function callIdBytes(uuid: string): Buffer {
  if (!UUID_RE.test(uuid)) throw new Error("Not a valid call id");
  return Buffer.from(uuid.replace(/-/g, ""), "hex");
}

export function callIdFromBytes(b: Uint8Array): string {
  if (b.length !== 16) throw new Error("Call id must be 16 bytes");
  const h = Buffer.from(b).toString("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
