"use client";

import { useCallback, useState } from "react";
import { approveAgent, explorerAddress, getFamily, setPaused, signedBySon, type AgentSummary, type ApiError, type FamilyView } from "@/lib/api-client";
import { formatNaira, formatUsdc } from "@/lib/core/format";
import { usePoll } from "@/lib/usePoll";
import { saveTokens, shortAddr } from "@/lib/site";
import { signWithWallet } from "@/lib/wallet";
import { EmptyLine, ErrorLine, ExplorerLink, Spinner } from "@/components/Notice";

export function SonClient({ familyId }: { familyId: string }) {
  const [view, setView] = useState<FamilyView | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [actionError, setActionError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [lastTx, setLastTx] = useState<{ label: string; url?: string } | null>(null);
  const [code, setCode] = useState("");

  const load = useCallback(async () => {
    // The son's link carries his token after #t= (never sent to the server in the URL); keep it in this browser.
    const m = typeof window !== "undefined" ? window.location.hash.match(/t=([0-9a-f]{64})/) : null;
    if (m) saveTokens(familyId, { son: m[1] });
    const r = await getFamily(familyId);
    if (r.ok) {
      setView(r.data);
      setError(null);
    } else setError(r.error);
  }, [familyId]);

  usePoll(load, 5000);

  async function approve(agentCode: string) {
    setBusy(`approve:${agentCode}`);
    setActionError(null);
    const code = agentCode.trim().toUpperCase();
    // Mainnet: the son signs with his own wallet. Devnet demo: the demo son signs on the server.
    const r = view?.network === "mainnet" ? await signedBySon(familyId, { kind: "approve", agentCode: code }, signWithWallet) : await approveAgent(familyId, code);
    setBusy(null);
    if (!r.ok) setActionError(r.error);
    else {
      setLastTx({ label: `Agent ${agentCode.toUpperCase()} approved on Solana`, url: r.data.explorerUrl });
      setCode("");
      load();
    }
  }

  async function togglePause() {
    if (!view) return;
    const next = !view.paused;
    setBusy("pause");
    setActionError(null);
    const r = view.network === "mainnet" ? await signedBySon(familyId, { kind: "pause", paused: next }, signWithWallet) : await setPaused(familyId, next);
    setBusy(null);
    if (!r.ok) setActionError(r.error);
    else {
      setLastTx({ label: next ? "Payments paused on Solana" : "Payments back on", url: r.data.explorerUrl });
      load();
    }
  }

  if (error && !view) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <ErrorLine error={error} what="This family could not load" />
      </div>
    );
  }
  if (!view) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-ink-faint sm:px-6">
        <Spinner /> Reading her account from Solana
      </div>
    );
  }

  const net = view.network;

  return (
    <>
      {/* balance band */}
      <section className="adire">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12">
          <p className="eyebrow">
            {view.mumName ? `${view.mumName}'s money` : "Mum's money"} · {net === "devnet" ? "Solana devnet, test money" : "Solana"}
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-2">
            <p className="mono-num text-6xl font-bold tracking-tight sm:text-8xl">
              {view.usdcBalance !== undefined ? formatUsdc(view.usdcBalance) : "?"}
              <span className="ml-2 text-2xl font-semibold text-ink-soft sm:text-3xl">USDC</span>
            </p>
            {view.nairaEstimate !== undefined && <p className="mono-num pb-2 text-2xl text-ink-soft">about {formatNaira(view.nairaEstimate)}</p>}
          </div>
          {view.usdcBalance === undefined && <p className="mt-2 text-ink-soft">The balance was not in the server&apos;s answer.</p>}
          <dl className="mt-10 grid gap-x-10 gap-y-5 sm:grid-cols-3">
            <Fact label="Daily cap">{view.dailyCap !== undefined ? <span className="mono-num">{formatUsdc(view.dailyCap)} USDC</span> : "Not reported"}</Fact>
            <Fact label="Most per call">{view.maxPerCall !== undefined ? <span className="mono-num">{formatUsdc(view.maxPerCall)} USDC</span> : "Not reported"}</Fact>
            <Fact label="Smart account">
              {view.multisig ? (
                <a className="mono-num text-indigo underline decoration-2 underline-offset-4" href={explorerAddress(view.multisig, net)} target="_blank" rel="noreferrer">
                  {shortAddr(view.multisig, 5)}
                </a>
              ) : (
                "Not reported"
              )}
            </Fact>
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-14 sm:px-6">
        {/* pause */}
        <section className={`flex flex-col gap-5 rounded-3xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8 ${view.paused ? "bg-palm text-paper" : "bg-paper-2"}`}>
          <div>
            <h2 className="font-display text-3xl">{view.paused ? "Payments are paused" : "Payments are on"}</h2>
            <p className={`mt-1 max-w-lg ${view.paused ? "opacity-90" : "text-ink-soft"}`}>
              {view.paused
                ? "No agent can be paid from her account until you turn payments back on. Solana enforces it."
                : "Pause if her phone is lost or something feels wrong. It takes effect on Solana at once."}
            </p>
            {view.locked && <p className="mt-2 font-semibold">Her PIN is locked after three wrong tries.</p>}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(view.paused)}
            onClick={togglePause}
            disabled={busy === "pause" || view.paused === undefined}
            className={`relative h-12 w-24 shrink-0 rounded-full transition ${view.paused ? "bg-paper/30" : "bg-leaf"}`}
          >
            <span className="sr-only">Pause payments</span>
            <span className={`absolute top-1.5 grid h-9 w-9 place-items-center rounded-full bg-paper text-ink shadow transition-all ${view.paused ? "left-1.5" : "left-[3.25rem]"}`}>
              {busy === "pause" ? <Spinner className="scale-75" /> : null}
            </span>
          </button>
        </section>

        {(actionError || lastTx) && (
          <div className="space-y-2">
            {actionError && <ErrorLine error={actionError} what="That did not go through" />}
            {lastTx && !actionError && (
              <p className="border-l-4 border-leaf pl-3">
                {lastTx.label}. <ExplorerLink href={lastTx.url} />
              </p>
            )}
          </div>
        )}

        {/* agents */}
        <section className="grid gap-14 md:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl">Approved agents</h2>
            <p className="mt-1 text-ink-soft">Her account can only pay these agents.</p>
            <AgentList agents={view.approved} empty="No approved agents yet." net={net} />
          </div>
          <div>
            <h2 className="font-display text-3xl">Waiting for your yes</h2>
            <p className="mt-1 text-ink-soft">Agents mum tried to pay who are not on your list yet.</p>
            <AgentList
              agents={view.pending}
              empty="Nobody is waiting."
              net={net}
              action={(a) => (
                <button type="button" className="btn btn-leaf !min-h-10 !px-4 text-sm" onClick={() => approve(a.code)} disabled={busy !== null}>
                  {busy === `approve:${a.code}` ? <Spinner /> : "Approve"}
                </button>
              )}
            />
            <form
              className="mt-8 flex items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (code.trim()) approve(code);
              }}
            >
              <label className="block flex-1">
                <span className="eyebrow">Approve an agent by code</span>
                <input className="field mono-num mt-1 uppercase" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Agent code" maxLength={16} />
              </label>
              <button type="submit" className="btn btn-ink" disabled={!code.trim() || busy !== null}>
                Approve
              </button>
            </form>
          </div>
        </section>

        {/* cash outs */}
        <section>
          <h2 className="font-display text-3xl">Recent cash outs</h2>
          <p className="mt-1 text-ink-soft">Every payment from her account, with its Solana transaction.</p>
          {view.payouts.length === 0 ? (
            <div className="mt-5">
              <EmptyLine>No cash outs yet.</EmptyLine>
            </div>
          ) : (
            <ul className="mt-5">
              {view.payouts.map((p, i) => (
                <li key={p.txSig ?? p.callId ?? i} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 border-b border-rule py-4 sm:grid-cols-[1fr_auto_auto]">
                  <div>
                    <p className="mono-num text-xl font-bold">{formatNaira(p.nairaCash)}</p>
                    <p className="text-sm text-ink-soft">
                      {p.agentName ?? p.agentCode ?? "Agent"}
                      {p.nairaFee > 0n ? ` · ${formatNaira(p.nairaFee)} fee` : ""}
                      {p.confirmedAt || p.createdAt ? ` · ${new Date((p.confirmedAt ?? p.createdAt)!).toLocaleString()}` : ""}
                    </p>
                  </div>
                  <span className={`text-sm font-semibold ${p.status === "confirmed" ? "text-leaf" : p.status === "failed" ? "text-palm" : "text-ink-soft"}`}>
                    {p.status === "confirmed" ? "Paid" : p.status === "failed" ? "Failed" : "Pending"}
                  </span>
                  <span className="col-span-2 sm:col-span-1">
                    <ExplorerLink href={p.explorerUrl}>Solana</ExplorerLink>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function AgentList({ agents, empty, action, net }: { agents: AgentSummary[]; empty: string; action?: (a: AgentSummary) => React.ReactNode; net: "devnet" | "mainnet" }) {
  if (agents.length === 0)
    return (
      <div className="mt-5">
        <EmptyLine>{empty}</EmptyLine>
      </div>
    );
  return (
    <ul className="mt-5">
      {agents.map((a) => (
        <li key={a.code} className="flex items-center justify-between gap-4 border-b border-rule py-4">
          <div className="min-w-0">
            <p className="font-display text-xl">{a.accountName ?? a.displayName}</p>
            <p className="text-sm text-ink-soft">
              <span className="mono-num font-semibold text-ink">{a.code}</span>
              {a.bankName ? ` · ${a.bankName}` : ""}
              {a.accountLast4 ? ` ****${a.accountLast4}` : ""}
              {a.feeNaira !== undefined ? ` · fee ${formatNaira(a.feeNaira)}` : ""}
            </p>
            {a.payoutAddress && (
              <a className="mono-num text-xs text-ink-faint underline" href={explorerAddress(a.payoutAddress, net)} target="_blank" rel="noreferrer">
                wallet {shortAddr(a.payoutAddress)}
              </a>
            )}
          </div>
          {action?.(a)}
        </li>
      ))}
    </ul>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-rule pt-3">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 text-lg">{children}</dd>
    </div>
  );
}
