"use client";

import { useInView } from "./Reveal";

const CHECKS = ["Is this an agent her son approved?", "Is it under today's cap?", "Has this call paid before?"];

/** Mum speaks, Solana pays only approved agents up to a cap, the agent sees paid. */
export function HowDiagram() {
  const { ref, inView } = useInView<HTMLDivElement>(0.3);
  const on = inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4";

  return (
    <div ref={ref} className="relative">
      {/* the thread that joins the three stops */}
      <svg className="pointer-events-none absolute left-[1.45rem] top-6 h-[calc(100%-3rem)] w-1 md:hidden" preserveAspectRatio="none" viewBox="0 0 4 100" aria-hidden>
        <line x1="2" y1="0" x2="2" y2="100" stroke="var(--rule-strong)" strokeWidth="2" strokeDasharray="3 4" />
      </svg>
      <svg className="pointer-events-none absolute left-[8%] right-[8%] top-[1.45rem] hidden h-1 md:block" preserveAspectRatio="none" viewBox="0 0 100 4" aria-hidden>
        <line x1="0" y1="2" x2="100" y2="2" stroke="var(--rule-strong)" strokeWidth="2" strokeDasharray="1 1.5" />
      </svg>
      {inView && (
        <span
          className="pointer-events-none absolute left-[8%] top-[1.1rem] hidden h-3.5 w-3.5 rounded-full bg-palm md:block"
          style={{ animation: "slide-x 3.6s cubic-bezier(.6,0,.3,1) infinite" }}
          aria-hidden
        />
      )}
      <style>{`@keyframes slide-x{0%{left:8%;opacity:0}8%{opacity:1}45%{left:50%}55%{left:50%}92%{left:91%;opacity:1}100%{left:91%;opacity:0}}`}</style>

      <ol className="relative grid gap-10 md:grid-cols-3 md:gap-8">
        <li className={`relative pl-14 transition-all duration-700 md:pl-0 ${on}`}>
          <Stop n="1" tone="bg-palm" />
          <h3 className="mt-0 font-display text-3xl md:mt-6">Mum speaks</h3>
          <p className="mt-2 max-w-xs text-ink-soft">
            She calls from any phone and says how much cash, and the agent&apos;s code. Sayso reads back the agent&apos;s real bank name and the exact amount. She presses her PIN.
          </p>
          <div className="mt-4 flex h-8 items-end gap-1 text-palm" aria-hidden>
            {Array.from({ length: 18 }).map((_, i) => (
              <i key={i} className="bar block w-1 rounded-full bg-current" style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 6) * 0.11}s` }} />
            ))}
          </div>
        </li>
        <li className={`relative pl-14 transition-all delay-200 duration-700 md:pl-0 ${on}`}>
          <Stop n="2" tone="bg-indigo" />
          <h3 className="mt-0 font-display text-3xl md:mt-6">Solana checks</h3>
          <p className="mt-2 max-w-xs text-ink-soft">The Sayso program asks her account to pay. Her account says yes only when all three are true:</p>
          <ul className="mt-4 space-y-2">
            {CHECKS.map((c, i) => (
              <li key={c} className={`flex items-start gap-2 transition-all duration-500 ${on}`} style={{ transitionDelay: `${600 + i * 250}ms` }}>
                <svg className="mt-1 shrink-0 text-leaf" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="m4 12.5 5 5L20 6.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="font-semibold">{c}</span>
              </li>
            ))}
          </ul>
        </li>
        <li className={`relative pl-14 transition-all delay-500 duration-700 md:pl-0 ${on}`}>
          <Stop n="3" tone="bg-leaf" />
          <h3 className="mt-0 font-display text-3xl md:mt-6">The agent sees paid</h3>
          <p className="mt-2 max-w-xs text-ink-soft">
            Seconds later his phone shows the exact amount, already in his own wallet, before he counts the cash. He has no box to type an amount into.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-leaf px-4 py-2 text-sm font-bold text-paper">
            <span className="pulse-dot h-2 w-2 rounded-full bg-current" /> PAID, confirmed on Solana
          </p>
        </li>
      </ol>
    </div>
  );
}

function Stop({ n, tone }: { n: string; tone: string }) {
  return (
    <span className={`absolute left-0 top-0 grid h-12 w-12 place-items-center rounded-full font-display text-xl text-paper md:static ${tone}`}>
      {n}
    </span>
  );
}
