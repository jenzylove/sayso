import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const PIN_RE = /^\d{4,6}$/;
export const isValidPin = (pin: string) => typeof pin === "string" && PIN_RE.test(pin);

function derive(pin: string, salt: Buffer): Buffer {
  return scryptSync(pin, salt, 32, { N: 16384, r: 8, p: 1 });
}

/** Returns hex hash and hex salt. Pass a hex salt only in tests. */
export function hashPin(pin: string, saltHex?: string): { hash: string; salt: string } {
  if (!isValidPin(pin)) throw new Error("PIN must be 4 to 6 digits");
  const salt = saltHex ? Buffer.from(saltHex, "hex") : randomBytes(16);
  return { hash: derive(pin, salt).toString("hex"), salt: salt.toString("hex") };
}

export function verifyPin(pin: string, hashHex: string, saltHex: string): boolean {
  if (!isValidPin(pin)) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = derive(pin, Buffer.from(saltHex, "hex"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
