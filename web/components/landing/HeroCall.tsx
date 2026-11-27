"use client";

import { useEffect, useState } from "react";

/**
 * One composed object, like a product shot: Sayso's real pieces stacked and overlapping,
 * mum's chip on the left, the agent's chip on the right. Quiet motion: the voice moves,
 * the PIN fills, the agent flips to PAID. Labelled as an example.
 */
export function HeroCall() {
  const [step, setStep] = useState(0); // 0..4 PIN digits, 5+ = paid, loops
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setStep(5); return; }
    const id = setInterval(() => setStep((s) => (s >= 9 ? 0 : s + 1)), 650);
    return () => clearInterval(id);
  }, []);
  const pins = Math.min(step, 4);
  const paid = step >= 5;

  return (
    <div className="relative mx-auto w-full max-w-[36rem] py-6 lg:py-0" aria-label="An example Sayso call">
      <div className="hero-glow" />
      <div className="relative z-10 sm:mx-[7.6rem]">

      {/* balance */}
      <div className="relative z-10 flex w-full items-center justify-between rounded-[1.4rem] bg-paper-2 p-4 shadow-[var(--shadow)]">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl border border-rule"><WalletIcon /></span>
          <div>
            <p className="text-[0.8rem] text-ink-soft">Mum&apos;s money</p>
            <p className="font-display text-lg leading-tight">₦124,141</p>
          </div>
        </div>
        <span className="rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-paper-2">From Tunde</span>
      </div>

      {/* the call: main glass card */}
      <div className="hero-card relative z-10 mt-2 w-full rounded-[1.4rem] p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <Wave />
          <span className="text-lg leading-none tracking-widest text-ink/70">•••</span>
        </div>
        <p className="mt-5 font-display text-[2rem] leading-none sm:text-[2.3rem]">₦20,000</p>
        <p className="mt-1 text-ink-soft">cash, to Musa Ibrahim</p>
        <div className="mt-5 flex items-center justify-between">
          <span className="font-mono text-sm tracking-[0.3em] text-ink/60">MONIEPOINT</span>
          <span className="font-mono text-sm text-ink/60">+ ₦200 fee</span>
        </div>
      </div>

      {/* PIN row */}
      <div className="relative z-10 mt-2 flex w-full items-center justify-between rounded-[1.4rem] bg-paper-2/85 p-4 shadow-[var(--shadow)] backdrop-blur">
        <div>
          <p className="text-[0.8rem] text-ink-soft">Her PIN, on the keypad</p>
          <div className="mt-2 flex gap-2">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-3 w-3 rounded-full transition-colors duration-200 ${i < pins ? "bg-ink" : "bg-paper-3"}`} />
            ))}
          </div>
        </div>
        <span className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors duration-300 ${paid ? "bg-leaf text-white" : "bg-ink text-paper-2"}`}>
          {paid ? "Paid" : "Confirm"}
        </span>
      </div>

      </div>

      {/* mum chip, left */}
      <div className="absolute left-0 top-[30%] z-20 hidden w-[8.5rem] flex-col items-center rounded-[1.2rem] bg-paper-2 p-3.5 text-center shadow-[var(--shadow)] sm:flex">
        <span className="grid h-12 w-12 place-items-center rounded-full border border-rule bg-[#fde3d8] font-display text-lg text-[#111114]">A</span>
        <p className="mt-2 font-display text-sm leading-tight">Mama Ada</p>
        <p className="text-xs text-ink-soft">Mum</p>
        <span className="mt-2.5 rounded-md bg-ink px-2.5 py-1 text-[0.7rem] font-semibold text-paper-2">On a call</span>
      </div>

      {/* agent chip, right */}
      <div className="absolute right-0 bottom-[2%] z-20 hidden w-[8.5rem] flex-col items-center rounded-[1.2rem] bg-[#cdeffd]/90 p-3.5 text-center text-[#111114] shadow-[var(--shadow)] backdrop-blur sm:flex">
        <span className="grid h-12 w-12 place-items-center rounded-full border border-black/10 bg-white font-display text-lg">M</span>
        <p className="mt-2 font-display text-sm leading-tight">Musa</p>
        <p className="text-xs text-black/60">POS agent</p>
        <span className={`mt-2.5 rounded-md px-2.5 py-1 text-[0.7rem] font-semibold transition-colors duration-300 ${paid ? "paid-pop bg-[#12a150] text-white" : "bg-[#111114] text-white"}`}>
          {paid ? "PAID" : "Waiting"}
        </span>
      </div>
    </div>
  );
}

function Wave() {
  return (
    <span className="flex h-6 items-center gap-[3px]" aria-hidden>
      {[0.45, 0.9, 0.6, 1, 0.7, 0.4].map((h, i) => (
        <span key={i} className="bar w-[3px] rounded-full bg-ink" style={{ height: `${h * 100}%`, animationDelay: `${i * 90}ms` }} />
      ))}
    </span>
  );
}

function WalletIcon() {
  return (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18M16 14.5h2" /></svg>);
}
