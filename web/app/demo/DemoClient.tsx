"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createDemoFamily, explorerAddress, getFamily, type ApiError, type FamilyCreated, type FamilyView } from "@/lib/api-client";
import { formatUsdc } from "@/lib/core/format";
import { DEMO_FAMILY_KEY, readLocal, shortAddr, writeLocal } from "@/lib/site";
import { ErrorLine, Spinner } from "@/components/Notice";
import { SonPhone } from "@/components/demo/SonPhone";
import { CallPhone } from "@/components/demo/CallPhone";
import { HackPanel } from "@/components/demo/HackPanel";

function loadSaved(): FamilyCreated | null {
  const raw = readLocal(DEMO_FAMILY_KEY);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as FamilyCreated;
    return v && typeof v.familyId === "string" ? v : null;
  } catch {
    return null;
  }
}

export function DemoClient() {
  const [family, setFamily] = useState<FamilyCreated | null>(null);
  const [view, setView] = useState<FamilyView | null>(null);
  const [viewError, setViewError] = useState<ApiError | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<ApiError | null>(null);
  const creatingRef = useRef<Promise<string | null> | null>(null);
  const [pin, setPin] = useState("");
  const [mumName, setMumName] = useState("");
  const pinOk = /^\d{4,6}$/.test(pin);

  useEffect(() => setFamily(loadSaved()), []);

  const refresh = useCallback(async (id: string) => {
    const r = await getFamily(id);
    if (r.ok) {
      setView(r.data);
      setViewError(null);
    } else setViewError(r.error);
  }, []);

  useEffect(() => {
    if (family) refresh(family.familyId);
  }, [family, refresh]);

  const ensureFamily = useCallback(async (): Promise<string | null> => {
    if (family) return family.familyId;
    if (creatingRef.current) return creatingRef.current;
    const p = (async () => {
      setCreating(true);
      setCreateError(null);
      // A visitor who jumps straight to the attacks gets a random PIN, shown to them on the call screen.
      const usePin = /^\d{4,6}$/.test(pin) ? pin : String(Math.floor(1000 + Math.random() * 9000));
      const r = await createDemoFamily({ pin: usePin, mumName: mumName.trim() || undefined });
      setCreating(false);
      creatingRef.current = null;
      if (!r.ok) {
        setCreateError(r.error);
        return null;
      }
      writeLocal(DEMO_FAMILY_KEY, JSON.stringify(r.data));
      setFamily(r.data);
      return r.data.familyId;
    })();
    creatingRef.current = p;
    return p;
  }, [family, pin, mumName]);

  function reset() {
    writeLocal(DEMO_FAMILY_KEY, null);
    setFamily(null);
    setView(null);
    setViewError(null);
  }

  const agentCode = family?.agentCode ?? view?.approved[0]?.code;
  const network = family?.network ?? "devnet";

  return (
    <>
      {/* STEP 1 */}
      <Step n={1} title="Set up mum's account" lead="You are her son. Give her a name and a PIN. Sayso creates her account on Solana that only you control, puts 100 test dollars in it, and approves one POS agent, Musa, so she can collect cash from him.">
        {!family ? (
          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              if (pinOk) ensureFamily();
            }}
          >
            <div className="grid max-w-xl gap-6 sm:grid-cols-2">
              <label className="block">
                <span className="eyebrow">Mum&apos;s name</span>
                <input className="field mt-1" placeholder="Mama" maxLength={40} value={mumName} onChange={(e) => setMumName(e.target.value)} />
              </label>
              <label className="block">
                <span className="eyebrow">Choose her PIN, 4 to 6 digits</span>
                <input
                  className="field mono-num mt-1 tracking-[0.4em]"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="••••"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </label>
            </div>
            <button type="submit" className="btn btn-ink" disabled={creating || !pinOk}>
              {creating ? (
                <>
                  <Spinner /> Creating her account on Solana
                </>
              ) : (
                "Create mum's account"
              )}
            </button>
            {!creating && <p className="text-sm text-ink-soft">You will type this PIN on mum&apos;s keypad in step 2. Sayso stores only a scrambled copy.</p>}
            {creating && <p className="text-ink-soft">This sends a few real transactions to devnet. It can take twenty seconds or so.</p>}
            {createError && <ErrorLine error={createError} what="Mum's account was not created" />}
          </form>
        ) : (
          <div className="rise space-y-5">
            <dl className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
              <Fact label="Mum's smart account (Squads)">
                <a className="mono-num font-semibold text-indigo underline decoration-2 underline-offset-4" href={explorerAddress(family.multisig, network)} target="_blank" rel="noreferrer">
                  {shortAddr(family.multisig, 6)}
                </a>
              </Fact>
              <Fact label="Her money lives in this vault">
                <a className="mono-num font-semibold text-indigo underline decoration-2 underline-offset-4" href={explorerAddress(family.vault, network)} target="_blank" rel="noreferrer">
                  {shortAddr(family.vault, 6)}
                </a>
              </Fact>
              <Fact label="Balance">
                {view?.usdcBalance !== undefined ? <span className="mono-num font-semibold">{formatUsdc(view.usdcBalance)} test USDC</span> : viewError ? <span className="text-ink-soft">Not readable yet</span> : <Spinner className="text-ink-faint" />}
              </Fact>
              <Fact label="Approved agent">
                {agentCode ? <span className="mono-num font-semibold">{agentCode}</span> : <span className="text-ink-soft">{viewError ? "Not readable yet" : "None yet"}</span>}
              </Fact>
            </dl>
            {viewError && <ErrorLine error={viewError} what="The son's view could not load" />}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href={`/son/${family.familyId}${family.sonToken ? `#t=${family.sonToken}` : ""}`} className="btn btn-ghost">
                Open the son&apos;s page
              </Link>
              <button type="button" onClick={reset} className="text-sm text-ink-soft underline underline-offset-4 hover:text-ink">
                Start over with a new family
              </button>
            </div>
          </div>
        )}
      </Step>

      {/* STEPS 2 and 3, side by side on a wide screen: mum's phone and the agent's phone */}
      <section className="border-t border-rule">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid gap-16 lg:grid-cols-2 lg:gap-12">
            <div>
              <StepHead n={2} title="Call as mum" lead="Now you are mum at Musa's POS stand. Press the green button and talk: say how much cash you want and the agent code MUSA. Sayso reads back the exact amount; type her PIN on the keypad to pay." />
              {agentCode && (
                <p className="mb-6 rounded-full bg-paper-2 px-4 py-2 text-[0.95rem]">
                  Try saying: <span className="font-display text-palm">&ldquo;I want five thousand naira, agent {agentCode.split("").join(" ")}.&rdquo;</span>
                </p>
              )}
              <CallPhone familyId={family?.familyId ?? null} demoPin={family?.demoPin} onPaid={() => family && refresh(family.familyId)} />
            </div>
            <div>
              <StepHead n={3} title="Watch the agent's phone" lead="This is Musa's screen. He has no box to type an amount. When mum's payment confirms on Solana, it shows PAID and the exact cash to count out." />
              {agentCode ? (
                <>
                  <div className="hidden lg:block">
                    <div className="mx-auto w-full max-w-[24rem] overflow-hidden rounded-[2.6rem] bg-[#11132e] p-3 shadow-[var(--shadow)]">
                      <iframe title="The POS agent's screen" src={`/agent/${encodeURIComponent(agentCode)}?embed=1`} className="h-[40rem] w-full rounded-[2rem] bg-paper" />
                    </div>
                  </div>
                  <div className="mt-4 flex justify-center lg:justify-start">
                    <a href={`/agent/${encodeURIComponent(agentCode)}`} target="_blank" rel="noreferrer" className="btn btn-ghost">
                      Open the agent&apos;s screen in a new tab
                    </a>
                  </div>
                  <p className="mt-3 text-center text-sm text-ink-soft lg:text-left">On a phone? Open it on a second phone to feel the moment he gets paid.</p>
                </>
              ) : (
                <p className="text-ink-soft">The agent&apos;s screen appears here once mum&apos;s account has an approved agent (step 1).</p>
              )}
            </div>
          </div>
          {family && (
            <div className="mt-16 grid gap-8 lg:grid-cols-2 lg:items-start lg:gap-12">
              <div>
                <h3 className="font-display text-2xl">A new agent? Her son decides.</h3>
                <p className="mt-2 max-w-md text-ink-soft">
                  Sayso only pays agents her son approved. Call again and ask for agent KEMI: Sayso refuses, and sends Kemi to her son&apos;s phone. One tap approves her on Solana; ask again and it pays.
                </p>
              </div>
              <SonPhone familyId={family.familyId} />
            </div>
          )}
        </div>
      </section>

      {/* STEP 4 */}
      <section id="hack" className="relative scroll-mt-4 overflow-hidden bg-indigo-deep text-on-indigo">
        <div className="adire-band absolute inset-0 opacity-50" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="flex items-start gap-4 sm:gap-6">
            <span className="font-display text-6xl leading-none text-[#ff8a5c] sm:text-7xl">4</span>
            <div>
              <h2 className="font-display text-4xl leading-[1.05] sm:text-5xl">Try to steal her money</h2>
              <p className="mt-3 max-w-2xl text-lg opacity-80">
                Pretend you hacked the Sayso server. Each button sends a real transaction to Solana devnet, signed with the real server key, with no safety checks before sending. Watch Solana refuse it.
              </p>
              {!family && <p className="mt-3 max-w-2xl opacity-70">No family yet? The first button you press makes one for you first.</p>}
            </div>
          </div>
          <HackPanel ensureFamily={ensureFamily} />
          <p className="mt-8 opacity-80">
            Every refusal is listed with its transaction on the{" "}
            <Link href="/proof" className="font-semibold underline underline-offset-4">
              proof page
            </Link>
            .
          </p>
        </div>
      </section>
    </>
  );
}

function Step({ n, title, lead, children }: { n: number; title: string; lead: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
      <StepHead n={n} title={title} lead={lead} />
      <div className="sm:pl-[5.5rem]">{children}</div>
    </section>
  );
}

function StepHead({ n, title, lead }: { n: number; title: string; lead: string }) {
  return (
    <div className="mb-8 flex items-start gap-4 sm:gap-6">
      <span className="w-12 shrink-0 font-display text-6xl leading-none text-palm sm:w-16 sm:text-7xl">{n}</span>
      <div>
        <h2 className="font-display text-4xl leading-[1.05] sm:text-5xl">{title}</h2>
        <p className="mt-3 max-w-xl text-lg text-ink-soft">{lead}</p>
      </div>
    </div>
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
