"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Keypair, Transaction, VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { formatNaira } from "@/lib/core/format";
import { getAgent, getAgentFeed, prepareCashout, submitCashout, type AgentProfile, type ApiError, type PayoutView } from "@/lib/api-client";
import { usePoll } from "@/lib/usePoll";
import { AGENT_KEY, readLocal, shortAddr } from "@/lib/site";
import { EmptyLine, ErrorLine, ExplorerLink, Spinner } from "@/components/Notice";
import { Wordmark } from "@/components/Wordmark";

const FRESH_MS = 3 * 60 * 1000;
const keyOf = (p: PayoutView) => p.txSig ?? p.callId ?? `${p.nairaCash}-${p.confirmedAt}`;

function chime(ctx: AudioContext) {
  const now = ctx.currentTime;
  [880, 1318.5].forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, now + i * 0.16);
    g.gain.exponentialRampToValueAtTime(0.35, now + i * 0.16 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start(now + i * 0.16);
    o.stop(now + i * 0.16 + 0.65);
  });
}

export function AgentScreen({ code, embed }: { code: string; embed: boolean }) {
  const [profile, setProfile] = useState<AgentProfile | null>(null);
  const [profileError, setProfileError] = useState<ApiError | null>(null);
  const [feed, setFeed] = useState<PayoutView[] | null>(null);
  const [feedError, setFeedError] = useState<ApiError | null>(null);
  const [moment, setMoment] = useState<PayoutView | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const seen = useRef<Set<string> | null>(null);
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    getAgent(code).then((r) => (r.ok ? setProfile(r.data) : setProfileError(r.error)));
  }, [code]);

  usePoll(
    async () => {
      const r = await getAgentFeed(code, profile?.network ?? "devnet");
      if (!r.ok) {
        setFeedError(r.error);
        return;
      }
      setFeedError(null);
      const items = r.data.filter((p) => p.status === "confirmed");
      setFeed(items);
      const first = seen.current === null;
      if (first) seen.current = new Set();
      const fresh: PayoutView[] = [];
      for (const p of items) {
        const k = keyOf(p);
        if (seen.current!.has(k)) continue;
        seen.current!.add(k);
        const t = p.confirmedAt ? Date.parse(p.confirmedAt) : NaN;
        if (!first || (Number.isFinite(t) && Date.now() - t < FRESH_MS)) fresh.push(p);
      }
      if (fresh.length) {
        setMoment(fresh[0]);
        try {
          navigator.vibrate?.([220, 90, 220]);
        } catch {}
        if (audio.current) chime(audio.current);
      }
    },
    2000,
    !profileError,
  );

  function armSound() {
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio.current = audio.current ?? new Ctx();
      audio.current.resume();
      chime(audio.current);
      setSoundOn(true);
    } catch {
      setSoundOn(false);
    }
  }

  if (profileError) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16">
        <ErrorLine error={profileError} what={`We could not open agent ${code}`} />
        <Link href="/agent" className="btn btn-ghost mt-6">
          Register as an agent
        </Link>
      </main>
    );
  }

  return (
    <main className={`relative mx-auto flex min-h-[100dvh] max-w-xl flex-col px-4 ${embed ? "pt-6" : "pt-4"} pb-10`}>
      {/* the paid moment */}
      {moment && <PaidMoment p={moment} onDone={() => setMoment(null)} />}

      <div className="flex items-center justify-between">
        {embed ? <Wordmark className="text-2xl" /> : <Link href="/" aria-label="Sayso home"><Wordmark className="text-2xl" /></Link>}
        <button type="button" onClick={armSound} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${soundOn ? "bg-leaf-soft text-leaf" : "bg-paper-2"}`}>
          {soundOn ? "Sound on" : "Turn on sound"}
        </button>
      </div>

      <header className="mt-8">
        <p className="eyebrow">Agent screen</p>
        <h1 className="mt-2 font-display text-4xl leading-tight">{profile?.displayName ?? <Spinner className="text-ink-faint" />}</h1>
        <p className="mt-1 text-ink-soft">
          Code <span className="mono-num font-bold text-ink">{code}</span>
          {profile?.bankName ? <> · {profile.bankName}</> : null}
          {profile?.maskedAccount ? <> {profile.maskedAccount}</> : null}
        </p>
      </header>

      <section className="mt-8 flex flex-1 flex-col">
        <div className="flex items-center gap-3 rounded-full bg-paper-2 px-4 py-3">
          <span className="relative flex h-3 w-3">
            <span className="ring absolute inset-0 rounded-full bg-leaf" />
            <span className="relative h-3 w-3 rounded-full bg-leaf" />
          </span>
          <p className="text-[0.98rem]">Waiting for a customer&apos;s call. Payments show here the moment they confirm.</p>
        </div>

        <h2 className="eyebrow mt-10">Recent payments</h2>
        <div className="mt-3">
          {feedError ? (
            <ErrorLine error={feedError} what="Payments could not load" />
          ) : feed === null ? (
            <Spinner className="text-ink-faint" />
          ) : feed.length === 0 ? (
            <EmptyLine>No payments yet. When a mum pays you, it appears here with its Solana link.</EmptyLine>
          ) : (
            <ul>
              {feed.map((p) => (
                <li key={keyOf(p)} className="flex items-baseline justify-between gap-3 border-b border-rule py-3">
                  <div>
                    <p className="mono-num text-xl font-bold">{formatNaira(p.nairaCash)}</p>
                    <p className="text-sm text-ink-soft">
                      {p.nairaFee > 0n ? <>plus {formatNaira(p.nairaFee)} fee · </> : null}
                      {p.confirmedAt ? new Date(p.confirmedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "confirmed"}
                    </p>
                  </div>
                  <ExplorerLink href={p.explorerUrl}>Solana</ExplorerLink>
                </li>
              ))}
            </ul>
          )}
        </div>

        {profile && <Cashout profile={profile} />}
      </section>
    </main>
  );
}

function PaidMoment({ p, onDone }: { p: PayoutView; onDone: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-leaf px-6 text-center text-paper" role="alertdialog" aria-label="Payment confirmed">
      <div className="adire-band pointer-events-none absolute inset-0 opacity-30" aria-hidden />
      <div className="relative">
        <p className="paid-pop font-mono text-sm uppercase tracking-[0.3em]">Confirmed on Solana</p>
        <p className="paid-pop mt-4 font-display text-[3.4rem] leading-none sm:text-8xl" style={{ animationDelay: "0.1s" }}>
          PAID
        </p>
        <p className="paid-pop mono-num mt-2 text-[3.2rem] font-bold leading-none tracking-tight sm:text-8xl" style={{ animationDelay: "0.2s" }}>
          {formatNaira(p.nairaCash)}
        </p>
        {p.nairaFee > 0n && <p className="mt-3 text-lg opacity-85">plus your {formatNaira(p.nairaFee)} fee, already in your wallet</p>}
        <p className="rise mt-10 font-display text-3xl leading-tight sm:text-4xl" style={{ animationDelay: "0.5s" }}>
          Count exactly {formatNaira(p.nairaCash)} for her.
        </p>
        <div className="mt-10 flex flex-col items-center gap-4 [&_a]:text-paper">
          <ExplorerLink href={p.explorerUrl}>See it on Solana</ExplorerLink>
          <button type="button" onClick={onDone} className="btn bg-paper text-leaf">
            Done, next customer
          </button>
        </div>
      </div>
    </div>
  );
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(b: Uint8Array): string {
  let s = "";
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}

function signWithLocalKey(txB64: string, kp: Keypair): string {
  const bytes = b64ToBytes(txB64);
  try {
    const vtx = VersionedTransaction.deserialize(bytes);
    vtx.sign([kp]);
    return bytesToB64(vtx.serialize());
  } catch {
    const tx = Transaction.from(bytes);
    tx.partialSign(kp);
    return bytesToB64(tx.serialize({ requireAllSignatures: false, verifySignatures: false }));
  }
}

/**
 * Automatic cash out. While this page is open on the phone that holds his wallet key, any money that
 * lands is sent, all of it, to his own bank through PAJ. He presses nothing.
 */
function Cashout({ profile }: { profile: AgentProfile }) {
  const [kp, setKp] = useState<Keypair | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<ApiError | null>(null);
  const [last, setLast] = useState<{ txSig: string; explorerUrl?: string; naira?: bigint } | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    const raw = readLocal(AGENT_KEY);
    if (!raw) return;
    try {
      setKp(Keypair.fromSecretKey(bs58.decode(raw)));
    } catch {}
  }, []);

  const ownsKey = kp && profile.payoutAddress ? kp.publicKey.toBase58() === profile.payoutAddress : false;
  const live = profile.network !== "devnet" && !!kp && ownsKey;

  useEffect(() => {
    if (!live || !kp) return;
    let stop = false;
    async function tick() {
      if (busy.current || stop || !kp) return;
      busy.current = true;
      const prep = await prepareCashout(profile.code);
      if (!prep.ok) {
        busy.current = false;
        if (prep.error.code !== "nothing_to_cash_out") setError(prep.error);
        return;
      }
      setError(null);
      setState("sending");
      let signed: string;
      try {
        signed = signWithLocalKey(prep.data.transaction, kp);
      } catch (e) {
        busy.current = false;
        setState("idle");
        setError({ code: "sign", message: `This phone could not sign the cash out: ${(e as Error).message}` });
        return;
      }
      const sub = await submitCashout(profile.code, prep.data.orderId, signed);
      busy.current = false;
      if (!sub.ok) {
        setState("idle");
        setError(sub.error);
      } else {
        setState("sent");
        setLast({ ...sub.data, naira: prep.data.nairaAmount });
      }
    }
    tick();
    const id = setInterval(tick, 15000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [live, kp, profile.code]);

  const bank = `${profile.bankName ?? "your bank"}${profile.maskedAccount ? ` ${profile.maskedAccount}` : ""}`;
  return (
    <div className="mt-12 border-t border-rule pt-6">
      <h2 className="font-display text-2xl">Naira to your bank</h2>
      {profile.network === "devnet" ? (
        <p className="mt-3 text-ink-soft">Test network: no naira moves. On the real network, every payment is sent to {bank} automatically.</p>
      ) : !kp ? (
        <p className="mt-3 text-ink-soft">Open this page on the phone you registered with, so payments can go to your bank automatically.</p>
      ) : !ownsKey ? (
        <p className="mt-3 text-ink-soft">This phone holds a different wallet ({shortAddr(kp.publicKey.toBase58())}). Open this page on the phone you registered with.</p>
      ) : state === "sending" ? (
        <p className="mt-3 flex items-center gap-2 font-semibold"><Spinner /> Sending to {bank}…</p>
      ) : state === "sent" && last ? (
        <div className="mt-3 space-y-1">
          <p className="font-semibold text-leaf">{last.naira ? `₦${last.naira.toLocaleString()} sent` : "Sent"} to {bank}. Watch for your bank alert.</p>
          <ExplorerLink href={last.explorerUrl}>See the transfer</ExplorerLink>
        </div>
      ) : (
        <p className="mt-3 text-ink-soft">Every payment goes to {bank} automatically while this page is open.</p>
      )}
      {error && (
        <div className="mt-3">
          <ErrorLine error={error} what="Sending to your bank did not go through" />
        </div>
      )}
    </div>
  );
}
