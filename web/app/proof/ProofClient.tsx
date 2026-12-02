"use client";

import { useEffect, useState } from "react";
import { explorerAddress, getCashouts, getDrills, type ApiError, type Cashout, type Drill } from "@/lib/api-client";
import { formatNaira } from "@/lib/core/format";
import { DEMO_FAMILY_KEY, PROGRAM_ID, SQUADS_PROGRAM_ID, readLocal, shortAddr } from "@/lib/site";
import { EmptyLine, ErrorLine, ExplorerLink, Spinner } from "@/components/Notice";

type Load<T> = { state: "loading" } | { state: "ok"; data: T } | { state: "error"; error: ApiError };

export function ProofClient() {
  const [drills, setDrills] = useState<Load<Drill[]>>({ state: "loading" });
  const [cashouts, setCashouts] = useState<Load<Cashout[]>>({ state: "loading" });
  const [family, setFamily] = useState<{ multisig: string; vault: string } | null>(null);

  useEffect(() => {
    getDrills().then((r) => setDrills(r.ok ? { state: "ok", data: r.data } : { state: "error", error: r.error }));
    getCashouts().then((r) => setCashouts(r.ok ? { state: "ok", data: r.data } : { state: "error", error: r.error }));
    try {
      const raw = readLocal(DEMO_FAMILY_KEY);
      if (raw) setFamily(JSON.parse(raw));
    } catch {}
  }, []);

  const passed = drills.state === "ok" ? drills.data.filter((d) => d.passed).length : 0;

  return (
    <>
      {/* DRILLS */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Refusals and drills</p>
            <h2 className="mt-3 max-w-2xl font-display text-4xl leading-[1.05] sm:text-5xl">Every trick we tried, and what Solana did.</h2>
          </div>
          {drills.state === "ok" && drills.data.length > 0 && (
            <p className="mono-num text-5xl font-bold">
              {passed}
              <span className="text-ink-faint">/{drills.data.length}</span>
              <span className="ml-2 align-middle font-sans text-base font-semibold text-ink-soft">as expected</span>
            </p>
          )}
        </div>
        <div className="mt-10">
          {drills.state === "loading" ? (
            <Spinner className="text-ink-faint" />
          ) : drills.state === "error" ? (
            <ErrorLine error={drills.error} what="Drill results could not load" />
          ) : drills.data.length === 0 ? (
            <EmptyLine>No drills have run yet. Results appear here once the drill suite runs against Solana.</EmptyLine>
          ) : (
            <ul>
              <li className="hidden grid-cols-[1.3fr_1fr_1fr_auto] gap-6 border-b-2 border-ink pb-2 md:grid">
                <span className="eyebrow">Trick</span>
                <span className="eyebrow">Expected</span>
                <span className="eyebrow">What happened</span>
                <span className="eyebrow">Proof</span>
              </li>
              {drills.data.map((d, i) => (
                <li key={`${d.name}-${i}`} className="grid gap-2 border-b border-rule py-5 md:grid-cols-[1.3fr_1fr_1fr_auto] md:gap-6">
                  <p className="flex items-start gap-3">
                    <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${d.passed ? "bg-leaf" : "bg-palm"}`} aria-label={d.passed ? "as expected" : "not as expected"} />
                    <span className="font-display text-xl">{d.name}</span>
                  </p>
                  <p className="text-ink-soft">
                    <span className="eyebrow mr-2 md:hidden">Expected</span>
                    {d.expected}
                  </p>
                  <p>
                    <span className="eyebrow mr-2 md:hidden">Happened</span>
                    <span className="break-words font-mono text-sm">{d.actual}</span>
                    {!d.passed && <span className="ml-2 text-sm font-semibold text-palm">Miss</span>}
                  </p>
                  <span className="text-sm">
                    <ExplorerLink href={d.explorerUrl}>{d.network === "mainnet" ? "Mainnet" : "Devnet"}</ExplorerLink>
                    {d.ranAt && <span className="block text-xs text-ink-faint">{new Date(d.ranAt).toLocaleString()}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* CASH OUTS */}
      <section className="bg-paper-2">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="eyebrow">Real naira</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl leading-[1.05] sm:text-5xl">Real naira at the bank</h2>
          <p className="mt-4 max-w-2xl text-lg text-ink-soft">
            Mainnet only. Each row is a real payment from a mum&apos;s account, the naira credited to the agent&apos;s bank, and the seconds from PIN to his PAID screen. So far these are our own runs, with a real OPay account standing in for the agent. Misses are listed too.
          </p>
          <div className="mt-10">
            {cashouts.state === "loading" ? (
              <Spinner className="text-ink-faint" />
            ) : cashouts.state === "error" ? (
              cashouts.error.code === "not_live" ? (
                <EmptyLine>None yet. This list is not live yet, and we will not show rows until real cash outs happen.</EmptyLine>
              ) : (
                <ErrorLine error={cashouts.error} what="Cash outs could not load" />
              )
            ) : cashouts.data.length === 0 ? (
              <EmptyLine>None yet. Real cash outs appear here as they happen, with their Solana and bank references.</EmptyLine>
            ) : (
              <ul>
                {cashouts.data.map((c, i) => (
                  <li key={c.txSig ?? i} className="grid gap-2 border-b border-rule py-5 sm:grid-cols-[1fr_1fr_auto] sm:gap-6">
                    <div>
                      <p className="mono-num text-2xl font-bold">{c.nairaCash !== undefined ? formatNaira(c.nairaCash) : c.usdc !== undefined ? `${(Number(c.usdc) / 1e6).toFixed(2)} USDC to naira` : "Cash out"}</p>
                      <p className="text-sm text-ink-soft">
                        {c.agentName ?? c.agentCode ?? "Agent"}
                        {c.agentCity ? `, ${c.agentCity}` : ""}
                      </p>
                    </div>
                    <p className="text-sm text-ink-soft">
                      {c.offrampRef ? <>Bank reference <span className="font-mono text-ink">{c.offrampRef}</span></> : "No bank reference yet"}
                      {c.secondsToAlert !== undefined ? <span className="block">PIN to PAID in {c.secondsToAlert} seconds</span> : null}
                      {c.status === "failed" ? <span className="block font-semibold text-palm">Miss: {c.error ?? "failed"}</span> : null}
                    </p>
                    <ExplorerLink href={c.explorerUrl}>Solana</ExplorerLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* ADDRESSES */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <p className="eyebrow">Check it yourself</p>
        <h2 className="mt-3 font-display text-4xl leading-[1.05] sm:text-5xl">The addresses</h2>
        <dl className="mt-10">
          <Addr label="Sayso program, same address on devnet and mainnet" addr={PROGRAM_ID} note="The only thing allowed to spend from a mum's account, and only by her son's rules." />
          <Addr label="Squads v4 program" addr={SQUADS_PROGRAM_ID} note="Holds each mum's smart account and enforces the daily cap and the approved list." />
          {family?.multisig && <Addr label="Your demo mum's smart account" addr={family.multisig} note="Made when you pressed step 1 on the demo page." />}
          {family?.vault && <Addr label="Her vault" addr={family.vault} />}
        </dl>
      </section>
    </>
  );
}

function Addr({ label, addr, note }: { label: string; addr: string; note?: string }) {
  return (
    <div className="grid gap-1 border-t border-rule py-5 md:grid-cols-[16rem_1fr] md:gap-6">
      <dt className="font-display text-xl">{label}</dt>
      <dd>
        <a href={explorerAddress(addr)} target="_blank" rel="noreferrer" className="mono-num break-all text-sm font-semibold text-indigo underline decoration-2 underline-offset-4 sm:text-base">
          <span className="sm:hidden">{shortAddr(addr, 8)}</span>
          <span className="hidden sm:inline">{addr}</span>
        </a>
        {note && <p className="mt-1 text-ink-soft">{note}</p>}
      </dd>
    </div>
  );
}
