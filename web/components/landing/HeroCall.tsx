"use client";

import { useEffect, useState } from "react";

/**
 * The hero plays one Sayso call on a loop: mum speaks, Sayso reads the quote,
 * she types her PIN, the agent's phone flips to PAID, her son gets a note.
 * It is an illustration of the flow (labelled as such), not live data.
 */
const QUOTE = "Twenty thousand naira cash, plus two hundred fee, to Musa Ibrahim, Moniepoint. Type your PIN.".split(" ");

// phase timeline in ms
const T = { mum: 0, quote: 1800, pin: 1800 + QUOTE.length * 170 + 400, paid: 0, son: 0, end: 0 };
T.paid = T.pin + 4 * 280 + 700;
T.son = T.paid + 1100;
T.end = T.son + 3200;

export function HeroCall() {
  const [t, setT] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setT(T.son + 1);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      setT((now - start) % T.end);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const words = t < T.quote ? 0 : Math.min(QUOTE.length, Math.floor((t - T.quote) / 170) + 1);
  const pins = t < T.pin ? 0 : Math.min(4, Math.floor((t - T.pin) / 280) + 1);
  const paid = t >= T.paid;
  const son = t >= T.son;
  const speaking = t >= T.quote && words < QUOTE.length;

  return (
    <div className="relative mx-auto w-full max-w-[34rem]" aria-label="An example Sayso call, animated">
      <div className="glow" />

      {/* Mum's call */}
      <div className="glass relative rounded-[2rem] p-5 sm:p-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-[#ffb38a] to-[#f472b6] font-display text-lg text-white">A</span>
            <div>
              <p className="font-display text-lg leading-tight">Mama Ada</p>
              <p className="text-sm text-ink-soft">On a call with Sayso</p>
            </div>
          </div>
          <Wave active={t < T.quote || speaking} />
        </div>

        <p className="mt-5 text-sm font-medium text-ink-soft">{t < T.quote ? "Mum" : "Sayso, in her son's voice"}</p>
        <p className="mt-1 min-h-[6.5rem] font-display text-[1.35rem] leading-snug sm:min-h-[7rem] sm:text-2xl">
          {t < T.quote ? (
            <span className="word-in">&ldquo;I want twenty thousand. The code is MUSA.&rdquo;</span>
          ) : (
            <>
              &ldquo;
              {QUOTE.slice(0, words).map((w, i) => (
                <span key={i}><span className="word-in">{w}</span>{i < QUOTE.length - 1 ? " " : ""}</span>
              ))}
              {words >= QUOTE.length ? "”" : <span className="caret">|</span>}
            </>
          )}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-rule pt-4">
          <div className="flex gap-2.5" aria-label={`${pins} of 4 PIN digits typed`}>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={`h-3.5 w-3.5 rounded-full transition-all duration-200 ${i < pins ? "scale-110 bg-ink" : "bg-paper-3"}`} />
            ))}
          </div>
          <span className="hidden text-xs text-ink-faint sm:inline">PIN typed on the keypad, never spoken</span>
        </div>
      </div>

      {/* Agent's phone */}
      <div className={`glass relative mt-3 ml-auto flex w-[85%] items-center justify-between rounded-3xl p-4 transition-all duration-500 sm:p-5 ${paid ? "translate-y-0 opacity-100" : "translate-y-3 opacity-60"}`}>
        <div>
          <p className="text-sm text-ink-soft">Musa&apos;s POS phone</p>
          <p className="font-display text-xl">{paid ? "₦20,200 received" : "Waiting for payment"}</p>
        </div>
        <span className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition-all duration-300 ${paid ? "paid-pop bg-leaf text-white" : "bg-paper-3 text-ink-faint"}`}>
          {paid ? "PAID" : "···"}
        </span>
      </div>

      {/* Son's note */}
      <div className={`glass relative mt-3 w-[78%] rounded-3xl p-4 transition-all duration-500 sm:p-5 ${son ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}>
        <p className="text-sm text-ink-soft">To Tunde, in London</p>
        <p className="mt-1 font-medium">Mama collected ₦20,000 at Musa&apos;s. Paid on Solana.</p>
      </div>

      <p className="relative mt-4 text-center text-xs text-ink-faint">An example call, animated</p>
    </div>
  );
}

function Wave({ active }: { active: boolean }) {
  return (
    <span className="flex h-8 items-center gap-[3px]" aria-hidden>
      {[0.5, 0.9, 0.6, 1, 0.7, 0.4, 0.8].map((h, i) => (
        <span
          key={i}
          className={`w-[4px] rounded-full bg-gradient-to-t from-[#f26b3a] to-[#f472b6] ${active ? "bar" : ""}`}
          style={{ height: `${h * 100}%`, animationDelay: `${i * 90}ms`, opacity: active ? 1 : 0.35 }}
        />
      ))}
    </span>
  );
}
