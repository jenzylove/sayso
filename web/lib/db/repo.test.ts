import { beforeEach, describe, expect, it, vi } from "vitest";

type Result = { data: unknown; error: { code?: string; message: string } | null };

// Queue of results; each terminal call (await, single, maybeSingle, rpc) pops one.
const results: Result[] = [];
const log: { op: string; args: unknown[] }[] = [];

function next(): Result {
  const r = results.shift();
  if (!r) throw new Error("test: no queued result");
  return r;
}

// A chainable fake of the supabase query builder; any shape is accepted on purpose.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function builder(): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const b: any = new Proxy(
    {},
    {
      get(_t, prop: string) {
        if (prop === "then") {
          return (res: (v: Result) => unknown, rej: (e: unknown) => unknown) => {
            try {
              return Promise.resolve(next()).then(res, rej);
            } catch (e) {
              return Promise.reject(e).then(res, rej);
            }
          };
        }
        return (...args: unknown[]) => {
          log.push({ op: prop, args });
          if (prop === "single" || prop === "maybeSingle") return Promise.resolve(next());
          return b;
        };
      },
    },
  );
  return b;
}

vi.mock("./client", () => ({
  db: () => ({
    from: (t: string) => {
      log.push({ op: "from", args: [t] });
      return builder();
    },
    rpc: (fn: string, args: unknown) => {
      log.push({ op: "rpc", args: [fn, args] });
      return Promise.resolve(next());
    },
  }),
}));

import {
  confirmPayout,
  createPendingPayout,
  getPayoutByCall,
  logEvent,
  recordPinFailure,
  toBig,
  toRate,
  upsertAgent,
  setOfframp,
} from "./repo";

const FAM = "11111111-1111-4111-8111-111111111111";
const AGT = "22222222-2222-4222-8222-222222222222";
const CALL = "33333333-3333-4333-8333-333333333333";

const payoutRow = { id: "p1", call_id: CALL, status: "pending", usdc_amount: "13333334", naira_cash: "20000" };

beforeEach(() => {
  results.length = 0;
  log.length = 0;
});

describe("pin lock", () => {
  it("returns the counts from the database and does not lock under 3", async () => {
    results.push({ data: [{ failures: 2, locked: false }], error: null });
    expect(await recordPinFailure(FAM)).toEqual({ failures: 2, locked: false });
    expect(log.some((l) => l.op === "update")).toBe(false);
  });

  it("reports locked at 3", async () => {
    results.push({ data: [{ failures: 3, locked: true }], error: null });
    expect(await recordPinFailure(FAM)).toEqual({ failures: 3, locked: true });
  });

  it("forces the lock if the database ever returns 3 failures unlocked", async () => {
    results.push({ data: [{ failures: 3, locked: false }], error: null });
    results.push({ data: null, error: null }); // setLocked update
    expect(await recordPinFailure(FAM)).toEqual({ failures: 3, locked: true });
    const upd = log.find((l) => l.op === "update");
    expect(upd?.args[0]).toEqual({ locked: true });
  });

  it("throws if the family does not exist", async () => {
    results.push({ data: [], error: null });
    await expect(recordPinFailure(FAM)).rejects.toThrow(/family not found/);
  });

  it("rejects a bad family id before touching the database", async () => {
    await expect(recordPinFailure("nope")).rejects.toThrow();
    expect(log.length).toBe(0);
  });
});

describe("createPendingPayout", () => {
  const input = { callId: CALL, familyId: FAM, agentId: AGT, nairaCash: 20000n, nairaFee: 200n, usdcAmount: 13_333_334n, rate: 1500 };

  it("inserts bigint amounts as decimal strings", async () => {
    results.push({ data: payoutRow, error: null });
    const r = await createPendingPayout(input);
    expect(r.alreadyPaid).toBe(false);
    const ins = log.find((l) => l.op === "insert")!.args[0] as Record<string, unknown>;
    expect(ins.usdc_amount).toBe("13333334");
    expect(ins.naira_cash).toBe("20000");
    expect(ins.naira_fee).toBe("200");
  });

  it("returns alreadyPaid with the existing payout on a duplicate call", async () => {
    results.push({ data: null, error: { code: "23505", message: "duplicate key" } });
    results.push({ data: { ...payoutRow, status: "confirmed" }, error: null });
    const r = await createPendingPayout(input);
    expect(r.alreadyPaid).toBe(true);
    expect(r.payout.status).toBe("confirmed");
  });

  it("throws on other database errors", async () => {
    results.push({ data: null, error: { code: "23503", message: "foreign key" } });
    await expect(createPendingPayout(input)).rejects.toThrow(/foreign key/);
  });

  it("rejects zero or negative money and bad rates", async () => {
    await expect(createPendingPayout({ ...input, usdcAmount: 0n })).rejects.toThrow();
    await expect(createPendingPayout({ ...input, nairaCash: -5n })).rejects.toThrow();
    await expect(createPendingPayout({ ...input, rate: 0 })).rejects.toThrow();
    await expect(createPendingPayout({ ...input, nairaCash: "12.5" })).rejects.toThrow();
    expect(log.length).toBe(0);
  });
});

describe("bigint conversion", () => {
  it("converts strings, numbers and bigints", () => {
    expect(toBig("13333334")).toBe(13_333_334n);
    expect(toBig(20000)).toBe(20000n);
    expect(toBig(5n)).toBe(5n);
    expect(toBig("9007199254740993")).toBe(9007199254740993n); // beyond Number.MAX_SAFE_INTEGER
  });
  it("refuses unsafe or malformed values", () => {
    expect(() => toBig(1.5)).toThrow();
    expect(() => toBig(2 ** 60)).toThrow();
    expect(() => toBig("12.5")).toThrow();
    expect(() => toBig(null)).toThrow();
  });
  it("parses rate", () => {
    expect(toRate("1512.35")).toBe(1512.35);
    expect(() => toRate("0")).toThrow();
    expect(() => toRate("abc")).toThrow();
  });
  it("upsertAgent uppercases the code and stores fee as string", async () => {
    results.push({ data: { id: AGT }, error: null });
    await upsertAgent({
      code: "musa42",
      displayName: "Musa",
      bankName: "Moniepoint",
      accountName: "MUSA IBRAHIM",
      accountLast4: "1234",
      payoutAddress: "addr",
      feeNaira: 200n,
      network: "devnet",
    });
    const row = log.find((l) => l.op === "upsert")!.args[0] as Record<string, unknown>;
    expect(row.code).toBe("MUSA42");
    expect(row.fee_naira).toBe("200");
  });
});

describe("other payout and event paths", () => {
  it("confirmPayout throws when no row matched", async () => {
    results.push({ data: null, error: { message: "JSON object requested, multiple (or no) rows returned" } });
    await expect(confirmPayout(CALL, "sig", "pda")).rejects.toThrow(/confirming the payout/);
  });

  it("getPayoutByCall returns null when none", async () => {
    results.push({ data: null, error: null });
    expect(await getPayoutByCall(CALL)).toBeNull();
  });

  it("setOfframp stores an ISO timestamp", async () => {
    results.push({ data: payoutRow, error: null });
    await setOfframp(CALL, "paj", "ref1", new Date("2026-11-27T10:00:00Z"));
    const patch = log.find((l) => l.op === "update")!.args[0] as Record<string, unknown>;
    expect(patch.naira_credited_at).toBe("2026-11-27T10:00:00.000Z");
  });

  it("logEvent turns bigint into strings so JSON does not fail", async () => {
    results.push({ data: { id: "e1" }, error: null });
    await logEvent(FAM, "cap_reached", { usdc: 13_333_334n });
    const row = log.find((l) => l.op === "insert")!.args[0] as { data: Record<string, unknown> };
    expect(row.data.usdc).toBe("13333334");
  });
});
