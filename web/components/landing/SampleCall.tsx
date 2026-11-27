"use client";

import { useEffect, useState } from "react";

type Line =
  | { who: "sayso" | "mum"; text: string }
  | { who: "pin" }
  | { who: "paid" };

// The sample call from the PRD. Captions only; no audio is played.
const SCRIPT: Line[] = [
  { who: "sayso", text: "Good afternoon Mama. How much cash do you want?" },
  { who: "mum", text: "Twenty thousand." },
  { who: "sayso", text: "What is the agent's code?" },
  { who: "mum", text: "M U S A four two." },
  { who: "sayso", text: "Twenty thousand naira, plus two hundred fee, to Musa Ibrahim at Moniepoint. Press your PIN." },
  { who: "pin" },
  { who: "sayso", text: "Paid. Count twenty thousand before you leave." },
  { who: "paid" },
];

const WORD_MS = 230;
const GAP_MS = 750;

function lineDuration(l: Line): number {
  if (l.who === "pin") return 2000;
  if (l.who === "paid") return 3800;
  return l.text.split(" ").length * WORD_MS + GAP_MS;
}

export function SampleCall() {
  const [idx, setIdx] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      if (idx + 1 >= SCRIPT.length) {
        setIdx(0);
        setCycle((c) => c + 1);
        setSeconds(0);
      } else setIdx(idx + 1);
    }, lineDuration(SCRIPT[idx]));
    return () => clearTimeout(t);
  }, [idx]);

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const visible = SCRIPT.slice(Math.max(0, idx - 2), idx + 1);
  const speaking = SCRIPT[idx].who;

  return (
    <div className="relative" aria-label="A sample Sayso call shown as captions">
      <div className="mb-5 flex items-center gap-3">
        <span className="relative grid h-9 w-9 place-items-center">
          <span className="ring absolute inset-0 rounded-full bg-leaf/40" />
          <span className="relative grid h-9 w-9 place-items-center rounded-full bg-leaf text-paper">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
            </svg>
          </span>
        </span>
        <div className="leading-tight">
          <p className="text-sm font-semibold">Mama calls Sayso</p>
          <p className="eyebrow !text-[0.65rem]">
            Sample call, captions only · <span className="mono-num">0:{String(seconds % 60).padStart(2, "0")}</span>
          </p>
        </div>
        <Voice active={speaking === "sayso" || speaking === "mum"} who={speaking} />
      </div>

      <div className="flex min-h-[17rem] flex-col justify-end gap-4 sm:min-h-[19rem]">
        {visible.map((l, i) => {
          const key = `${cycle}-${idx - (visible.length - 1 - i)}`;
          const old = i < visible.length - 1;
          return (
            <div key={key} className={`transition-opacity duration-500 ${old ? "opacity-35" : ""}`}>
              <CaptionLine line={l} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Voice({ active, who }: { active: boolean; who: Line["who"] }) {
  return (
    <span className={`ml-auto flex h-6 items-center gap-[3px] ${who === "mum" ? "text-palm" : "text-indigo"}`} aria-hidden>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <i
          key={i}
          className={`block w-[3px] rounded-full bg-current ${active ? "bar" : ""}`}
          style={{ height: active ? 22 : 4, animationDelay: `${(i * 0.13) % 0.6}s` }}
        />
      ))}
    </span>
  );
}

function CaptionLine({ line }: { line: Line }) {
  if (line.who === "pin") {
    return (
      <div>
        <p className="eyebrow mb-1">Mama presses her PIN</p>
        <div className="flex gap-3">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="word-in block h-5 w-5 rounded-full bg-ink"
              style={{ animationDelay: `${0.25 + i * 0.32}s` }}
            />
          ))}
        </div>
      </div>
    );
  }
  if (line.who === "paid") {
    return (
      <div className="paid-pop inline-flex items-center gap-3 rounded-full bg-leaf px-5 py-3 text-paper">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="m4 12.5 5 5L20 6.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-sm font-semibold">Musa&apos;s screen:</span>
        <span className="mono-num text-lg font-bold">PAID ₦20,000</span>
      </div>
    );
  }
  const words = line.text.split(" ");
  return (
    <div>
      <p className="eyebrow mb-1">{line.who === "mum" ? "Mama" : "Sayso"}</p>
      <p
        className={`font-display leading-[1.12] ${
          line.who === "mum" ? "text-[1.9rem] text-palm sm:text-[2.4rem]" : "text-[1.45rem] text-ink sm:text-[1.8rem]"
        }`}
      >
        {words.map((w, i) => (
          <span key={i} className="word-in" style={{ animationDelay: `${i * (WORD_MS / 1000)}s` }}>
            {w}&nbsp;
          </span>
        ))}
      </p>
    </div>
  );
}
