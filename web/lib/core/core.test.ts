import { describe, it, expect } from "vitest";
import { quote } from "./quote";
import { hashPin, verifyPin } from "./pin";
import { newCallId, callIdBytes, callIdFromBytes } from "./callId";
import { formatNaira, formatUsdc, spokenNaira } from "./format";

describe("quote", () => {
  it("adds cash and fee and rounds usdc up", () => {
    const q = quote({ cashNaira: 20000n, feeNaira: 200n, nairaPerUsdc: 1500 });
    expect(q.totalNaira).toBe(20200n);
    expect(q.usdcBaseUnits).toBe(13_466_667n);
    expect(q.nairaPerUsdc).toBe(1500);
  });
  it("exact division does not round up", () => {
    expect(quote({ cashNaira: 1400n, feeNaira: 100n, nairaPerUsdc: 1500 }).usdcBaseUnits).toBe(1_000_000n);
  });
  it("rejects bad input", () => {
    expect(() => quote({ cashNaira: 0n, feeNaira: 1n, nairaPerUsdc: 1500 })).toThrow();
    expect(() => quote({ cashNaira: 1n, feeNaira: 0n, nairaPerUsdc: 1500 })).toThrow();
    expect(() => quote({ cashNaira: -5n, feeNaira: 1n, nairaPerUsdc: 1500 })).toThrow();
    expect(() => quote({ cashNaira: 5n, feeNaira: 1n, nairaPerUsdc: 0 })).toThrow();
    expect(() => quote({ cashNaira: 5n, feeNaira: 1n, nairaPerUsdc: NaN })).toThrow();
  });
});

describe("pin", () => {
  it("verifies the right pin and rejects the wrong one", () => {
    const { hash, salt } = hashPin("4821");
    expect(salt).toHaveLength(32);
    expect(verifyPin("4821", hash, salt)).toBe(true);
    expect(verifyPin("4822", hash, salt)).toBe(false);
    expect(verifyPin("48210", hash, salt)).toBe(false);
  });
  it("is deterministic for a given salt and salts differ otherwise", () => {
    const a = hashPin("123456");
    expect(hashPin("123456", a.salt).hash).toBe(a.hash);
    expect(hashPin("123456").salt).not.toBe(a.salt);
  });
  it("only accepts 4 to 6 digits", () => {
    for (const bad of ["123", "1234567", "12a4", "", " 1234"]) {
      expect(() => hashPin(bad)).toThrow();
      expect(verifyPin(bad, "00", "00")).toBe(false);
    }
  });
});

describe("callId", () => {
  it("makes uuid v4 and round trips bytes", () => {
    const id = newCallId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    const b = callIdBytes(id);
    expect(b.length).toBe(16);
    expect(callIdFromBytes(b)).toBe(id);
  });
  it("rejects junk", () => {
    expect(() => callIdBytes("nope")).toThrow();
  });
});

describe("format", () => {
  it("formats naira", () => {
    expect(formatNaira(20000n)).toBe("₦20,000");
    expect(formatNaira(0n)).toBe("₦0");
    expect(formatNaira(1234567n)).toBe("₦1,234,567");
  });
  it("formats usdc", () => {
    expect(formatUsdc(12_340_000n)).toBe("12.34");
    expect(formatUsdc(13_466_667n)).toBe("13.46");
    expect(formatUsdc(5_000n)).toBe("0.00");
    expect(formatUsdc(0n)).toBe("0.00");
  });
  it("speaks naira", () => {
    expect(spokenNaira(20000n)).toBe("twenty thousand naira");
    expect(spokenNaira(200n)).toBe("two hundred naira");
    expect(spokenNaira(25n)).toBe("twenty five naira");
    expect(spokenNaira(1n)).toBe("one naira");
    expect(spokenNaira(1500n)).toBe("one thousand five hundred naira");
    expect(spokenNaira(1005n)).toBe("one thousand and five naira");
    expect(spokenNaira(20200n)).toBe("twenty thousand two hundred naira");
    expect(spokenNaira(115000n)).toBe("one hundred and fifteen thousand naira");
    expect(spokenNaira(3_000_000n)).toBe("three million naira");
    expect(spokenNaira(2_500_000_001n)).toBe("two billion five hundred million and one naira");
  });
});
