"use client";

import { useEffect, useState } from "react";
import { useInView } from "./Reveal";

const TYPED = ["2", "25", "25,0", "25,00", "25,000"];

/** The POS trick in one picture: the agent keys 25,000, hands over 20,000. */
export function PosTrick() {
  const { ref, inView } = useInView<HTMLDivElement>(0.35);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const t = setInterval(() => setStep((s) => (s >= 12 ? 0 : s + 1)), 520);
    return () => clearInterval(t);
  }, [inView]);

  const typed = step === 0 ? "" : TYPED[Math.min(step, TYPED.length) - 1];
  const showCash = step >= 7;
  const showGap = step >= 9;

  return (
    <div ref={ref} className="relative grid items-center gap-10 md:grid-cols-[1fr_auto_1fr]">
      {/* terminal, seen from the agent's side */}
      <figure className="mx-auto w-[15.5rem]">
        <div className="relative rounded-[2rem] bg-[#22243f] p-4 pb-5 shadow-[var(--shadow)]" style={{ transform: "rotate(-4deg)" }}>
          <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-[#3a3d64]" />
          <div className="rounded-xl bg-[#c9e3c4] px-3 py-3 text-[#15301c]">
            <p className="font-mono text-[0.6rem] uppercase tracking-widest opacity-70">Withdrawal</p>
            <p className="mono-num mt-1 h-9 text-[1.7rem] font-bold leading-9">
              ₦{typed}
              <span className="caret">_</span>
            </p>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((k) => (
              <span key={k} className="grid h-8 place-items-center rounded-lg bg-[#34375c] font-mono text-sm text-[#d9d7ea]">
                {k}
              </span>
            ))}
          </div>
        </div>
        <figcaption className="mt-6 text-center">
          <span className="eyebrow">Agent keys</span>
          <span className="mono-num block text-3xl font-bold text-palm">₦25,000</span>
        </figcaption>
      </figure>

      <div className="hidden text-ink-faint md:block" aria-hidden>
        <svg width="90" height="40" viewBox="0 0 90 40" fill="none">
          <path d="M2 20h80m-12-12 12 12-12 12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <p
        className={`stamp pointer-events-none mx-auto w-fit whitespace-nowrap md:absolute md:left-1/2 md:top-[44%] md:-translate-x-1/2 rounded-md border-4 border-palm px-4 py-1 font-display text-3xl text-palm transition-opacity sm:text-4xl ${
          showGap ? "opacity-100" : "opacity-0"
        }`}
        key={showGap ? "on" : "off"}
        style={{ background: "color-mix(in srgb, var(--paper) 85%, transparent)" }}
        aria-hidden={!showGap}
      >
        ₦5,000 gone
      </p>

      {/* cash she receives */}
      <figure className="mx-auto w-[15.5rem]">
        <div className="relative h-[13.5rem]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="absolute left-1/2 top-1/2 h-24 w-48 rounded-md border border-[#6b4a2a]/30 bg-[#d7b48a] shadow-sm transition-all duration-500 dark:bg-[#b99266]"
              style={{
                transform: showCash
                  ? `translate(-50%, calc(-50% + ${(i - 3) * 7}px)) rotate(${(i - 3) * 2.2}deg)`
                  : `translate(-50%, 80%) rotate(0deg)`,
                opacity: showCash ? 1 : 0,
                transitionDelay: `${i * 60}ms`,
              }}
            >
              <div className="flex h-full items-center justify-between px-3 text-[#4c3019]">
                <span className="font-display text-2xl">1000</span>
                <span className="h-14 w-14 rounded-full border-2 border-[#4c3019]/30" />
              </div>
            </div>
          ))}
        </div>
        <figcaption className="mt-6 text-center">
          <span className="eyebrow">Mama is handed</span>
          <span className="mono-num block text-3xl font-bold text-ink">₦20,000</span>
        </figcaption>
      </figure>


    </div>
  );
}
