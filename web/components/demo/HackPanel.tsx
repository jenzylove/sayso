"use client";

import { useState } from "react";
import { runHack, type ApiError, type Attack, type HackResult } from "@/lib/api-client";
import { ErrorLine, ExplorerLink, Spinner } from "@/components/Notice";

const ATTACKS: { id: Attack; title: string; what: string }[] = [
  { id: "attacker_address", title: "Send her money to an attacker", what: "The server key asks the Sayso program to pay a wallet her son never approved." },
  { id: "over_limit", title: "Take more than her son allows", what: "The server key asks for ten times the most her son allows in one payment." },
  { id: "replay", title: "Replay a call that already paid", what: "The server key sends a paid call again, hoping to pay twice. Make one real payment as mum first." },
  { id: "unapproved_agent", title: "Pay an agent the son never approved", what: "A real registered agent, but her son has not said yes yet." },
  { id: "drain_vault", title: "Empty the whole account", what: "The server key goes around Sayso and asks Squads directly to move her money." },
];

type Row = { busy: boolean; result?: HackResult; error?: ApiError };

export function HackPanel({ ensureFamily }: { ensureFamily: () => Promise<string | null> }) {
  const [rows, setRows] = useState<Record<Attack, Row>>({} as Record<Attack, Row>);

  async function attack(id: Attack) {
    setRows((r) => ({ ...r, [id]: { busy: true } }));
    const familyId = await ensureFamily();
    if (!familyId) {
      setRows((r) => ({ ...r, [id]: { busy: false, error: { code: "no_family", message: "Mum's demo account could not be created, so there is nothing to attack yet." } } }));
      return;
    }
    const res = await runHack(familyId, id);
    setRows((r) => ({ ...r, [id]: res.ok ? { busy: false, result: res.data } : { busy: false, error: res.error } }));
  }

  return (
    <ol className="mt-10">
      {ATTACKS.map((a, i) => {
        const row = rows[a.id];
        return (
          <li key={a.id} className="grid gap-4 border-t border-on-indigo/15 py-6 md:grid-cols-[3rem_1fr_minmax(16rem,22rem)] md:items-start">
            <span className="font-mono text-sm opacity-60">0{i + 1}</span>
            <div>
              <p className="font-display text-2xl sm:text-[1.9rem]">{a.title}</p>
              <p className="mt-1 max-w-lg opacity-75">{a.what}</p>
            </div>
            <div className="min-h-[3.25rem]">
              {!row?.result && (
                <button
                  type="button"
                  onClick={() => attack(a.id)}
                  disabled={row?.busy}
                  className="btn w-full bg-[#ff8a5c] text-[#1a1030] sm:w-auto"
                >
                  {row?.busy ? (
                    <>
                      <Spinner /> Sending to Solana
                    </>
                  ) : (
                    "Try it"
                  )}
                </button>
              )}
              {row?.error && (
                <div className="mt-3 rounded-lg bg-paper p-3 text-ink">
                  <ErrorLine error={row.error} what="Could not run this attack" />
                </div>
              )}
              {row?.result && <Verdict result={row.result} onAgain={() => attack(a.id)} />}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Verdict({ result, onAgain }: { result: HackResult; onAgain: () => void }) {
  if (!result.refused) {
    return (
      <div className="rounded-lg bg-paper p-4 text-ink">
        <p className="font-display text-xl text-palm">Solana did not refuse this one.</p>
        <p className="mt-1 text-sm text-ink-soft">That is a real finding and it should be on the proof page. Error reported: {result.error}</p>
        <div className="mt-2">
          <ExplorerLink href={result.explorerUrl} />
        </div>
      </div>
    );
  }
  return (
    <div className="relative">
      <p className="stamp inline-block rounded-md border-4 border-[#ff8a5c] px-3 py-0.5 font-display text-3xl text-[#ff8a5c]">Refused</p>
      <p className="mt-3 text-sm opacity-80">Solana said:</p>
      <p className="break-all font-mono text-base font-bold text-[#f5c451]">{result.error}</p>
      {result.passed === false && result.expected && (
        <p className="mt-1 text-sm opacity-80">
          Refused, but not with the error we expected ({result.expected}). It is listed on the proof page as a miss.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4 [&_a]:text-[#c9d0ff]">
        <ExplorerLink href={result.explorerUrl}>See the refused transaction</ExplorerLink>
        <button type="button" onClick={onAgain} className="text-sm underline opacity-70 hover:opacity-100">
          Try again
        </button>
      </div>
    </div>
  );
}
