"use client";

import { useEffect, useState } from "react";
import { approveAgent, getFamily, type ApiError, type FamilyView } from "@/lib/api-client";

/**
 * The son's phone in the demo. When mum asks for an agent her son has not approved, Sayso refuses
 * to pay and sends that agent here. One tap approves him on Solana (a Squads config transaction);
 * then mum can ask again and it pays.
 */
export function SonPhone({ familyId }: { familyId: string }) {
  const [view, setView] = useState<FamilyView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<{ code: string; url?: string } | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    let stop = false;
    async function load() {
      const r = await getFamily(familyId);
      if (!stop && r.ok) setView(r.data);
    }
    load();
    const id = setInterval(load, 3000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [familyId]);

  async function approve(code: string) {
    setBusy(code);
    setError(null);
    const r = await approveAgent(familyId, code);
    setBusy(null);
    if (!r.ok) setError(r.error);
    else setDone({ code, url: r.data.explorerUrl });
  }

  const pending = view?.pending ?? [];
  return (
    <div className="rounded-[2rem] bg-paper-2 p-6 shadow-[var(--shadow)] sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-ink-soft">Her son&apos;s phone</p>
      {pending.length === 0 ? (
        <p className="mt-3 text-ink-soft">
          Nothing waiting. Ask Sayso for agent <span className="font-display text-ink">K E M I</span> on the call: she is new, so Sayso will not pay her and sends her here for her son to approve.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {pending.map((a) => (
            <li key={a.code} className="flex items-center justify-between gap-4 rounded-2xl border border-rule p-4">
              <div>
                <p className="font-display text-lg">Mum wants to use a new agent</p>
                <p className="text-ink-soft">{a.accountName ?? a.displayName ?? a.code}{a.bankName ? `, ${a.bankName}` : ""} · code {a.code}</p>
              </div>
              <button type="button" className="btn btn-palm shrink-0" disabled={busy !== null} onClick={() => approve(a.code)}>
                {busy === a.code ? "Approving…" : "Approve"}
              </button>
            </li>
          ))}
        </ul>
      )}
      {done && (
        <p className="mt-4 font-semibold text-leaf">
          {done.code} approved on Solana.{" "}
          {done.url && <a href={done.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">See the transaction</a>}{" "}
          Now ask Sayso again and it pays.
        </p>
      )}
      {error && <p className="mt-4 text-palm">{error.message}</p>}
    </div>
  );
}
