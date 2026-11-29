import { describe, it, expect } from "vitest";
import { Keypair } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { dailyPda, guardPda, intentPda, memberPda } from "./pdas";
import { initGuardIx, payIx, updateGuardIx } from "./ix";
import { classifyError } from "./pay";
import { decodeGuard, decodeIntent } from "./read";
import { callIdBytes, newCallId } from "../core/callId";

const k = () => Keypair.generate().publicKey;

describe("pdas", () => {
  it("are deterministic and distinct per input", () => {
    const ms = k();
    expect(guardPda(ms).equals(guardPda(ms))).toBe(true);
    expect(guardPda(ms).equals(memberPda(ms))).toBe(false);
    expect(intentPda(ms, callIdBytes(newCallId())).equals(intentPda(ms, callIdBytes(newCallId())))).toBe(false);
    expect(() => intentPda(ms, Buffer.alloc(3))).toThrow();
  });
});

describe("instruction builders", () => {
  it("pay returns the ata create first and uses the documented account order", () => {
    const server = k(), ms = k(), vault = k(), sl = k(), mint = k(), dest = k();
    const callId = callIdBytes(newCallId());
    const ixs = payIx({ server, family: { multisig: ms, vault, spendingLimit: sl, mint }, callId, amount: 5n, nairaCash: 1n, nairaFee: 2n, destination: dest });
    expect(ixs).toHaveLength(2);
    const pay = ixs[1];
    expect(pay.keys).toHaveLength(15);
    // Sayso's own daily total is the last account, writable
    expect(pay.keys[14].pubkey.equals(dailyPda(ms)) && pay.keys[14].isWritable).toBe(true);
    expect(pay.keys[0].pubkey.equals(server) && pay.keys[0].isSigner).toBe(true);
    expect(pay.keys[2].pubkey.equals(intentPda(ms, callId))).toBe(true);
    expect(pay.keys[10].pubkey.equals(getAssociatedTokenAddressSync(mint, dest))).toBe(true);
    // disc 8 | call_id 16 | amount 8 | decimals 1 | cash 8 | fee 8
    expect(pay.data).toHaveLength(49);
    expect(pay.data.readBigUInt64LE(24)).toBe(5n);
    expect(pay.data[32]).toBe(6);
    expect(pay.data.readBigUInt64LE(33)).toBe(1n);
    expect(pay.data.readBigUInt64LE(41)).toBe(2n);
  });
  it("init and update guard encode their args", () => {
    const owner = k(), ms = k(), server = k();
    expect(initGuardIx({ owner, multisig: ms, server, maxPerCall: 7n }).data).toHaveLength(8 + 32 + 8);
    const u = updateGuardIx({ owner, multisig: ms, paused: true });
    expect(u.data.subarray(8)).toEqual(Buffer.from([0, 0, 1, 1]));
  });
});

describe("error classification", () => {
  it.each([
    ["Error Code: InvalidDestination. Error Number", "InvalidDestination"],
    ["Error Code: SpendingLimitExceeded.", "SpendingLimitExceeded"],
    ["Error Code: AboveMaxPerCall.", "AboveMaxPerCall"],
    ["Error Code: Paused. Error Number: 6004", "Paused"],
    ["Error Code: NotGuardServer.", "NotGuardServer"],
    ["Allocate: account Address { address: X } already in use", "AlreadyPaid"],
    ["something else", "Unknown"],
  ])("%s", (text, code) => expect(classifyError(text)).toBe(code));
});

describe("decoders", () => {
  it("decode guard and intent layouts", () => {
    const g = Buffer.alloc(8 + 32 * 3 + 8 + 1 + 8 + 2);
    const ms = k(), owner = k(), server = k();
    ms.toBuffer().copy(g, 8); owner.toBuffer().copy(g, 40); server.toBuffer().copy(g, 72);
    g.writeBigUInt64LE(25_000_000n, 104); g[112] = 1; g.writeBigUInt64LE(3n, 113);
    const dg = decodeGuard(k(), g);
    expect(dg.multisig.equals(ms) && dg.owner.equals(owner) && dg.server.equals(server)).toBe(true);
    expect([dg.maxPerCall, dg.paused, dg.payouts]).toEqual([25_000_000n, true, 3n]);

    const i = Buffer.alloc(161);
    const id = newCallId(), dest = k();
    callIdBytes(id).copy(i, 40); dest.toBuffer().copy(i, 56);
    i.writeBigUInt64LE(9n, 120); i.writeBigUInt64LE(20_000n, 128); i.writeBigUInt64LE(200n, 136);
    i.writeBigUInt64LE(77n, 144); i.writeBigInt64LE(1700000000n, 152);
    const di = decodeIntent(k(), i);
    expect(di.callId).toBe(id);
    expect(di.destination.equals(dest)).toBe(true);
    expect([di.amount, di.nairaCash, di.nairaFee, di.slot, di.unixTime]).toEqual([9n, 20_000n, 200n, 77n, 1700000000n]);
  });
});
