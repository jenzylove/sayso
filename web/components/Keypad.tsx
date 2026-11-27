"use client";

import { useState } from "react";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

/** A phone style keypad for a 4 to 6 digit PIN. The PIN goes straight to onSubmit, never to the voice model. */
export function Keypad({
  onSubmit,
  busy,
  disabled,
  tone = "dark",
}: {
  onSubmit: (pin: string) => void | Promise<void>;
  busy?: boolean;
  disabled?: boolean;
  tone?: "dark" | "light";
}) {
  const [pin, setPin] = useState("");
  const keyCls =
    tone === "dark"
      ? "bg-white/10 text-[#f4ecdc] hover:bg-white/20 active:bg-white/30"
      : "bg-paper-2 text-ink hover:bg-paper-3";

  function press(k: string) {
    if (busy || disabled) return;
    if (k === "del") setPin((p) => p.slice(0, -1));
    else if (k && pin.length < 6) setPin((p) => p + k);
  }

  async function submit() {
    if (pin.length < 4 || busy || disabled) return;
    const p = pin;
    setPin("");
    await onSubmit(p);
  }

  return (
    <div
      className="select-none"
      onKeyDown={(e) => {
        if (/^\d$/.test(e.key)) press(e.key);
        else if (e.key === "Backspace") press("del");
        else if (e.key === "Enter") submit();
      }}
    >
      <div className="mb-4 flex h-6 items-center justify-center gap-3" aria-label={`${pin.length} digits entered`}>
        {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
          <span key={i} className={`block h-3.5 w-3.5 rounded-full transition ${i < pin.length ? "scale-110 bg-current" : "bg-current opacity-25"}`} />
        ))}
      </div>
      <div className="mx-auto grid max-w-[16rem] grid-cols-3 gap-3">
        {KEYS.map((k, i) =>
          k === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              onClick={() => press(k)}
              disabled={busy || disabled}
              aria-label={k === "del" ? "Delete last digit" : k}
              className={`grid h-14 place-items-center rounded-full font-mono text-xl transition ${keyCls}`}
            >
              {k === "del" ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M9 5h11v14H9l-6-7zM12.5 9.5l5 5m0-5-5 5" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                </svg>
              ) : (
                k
              )}
            </button>
          ),
        )}
      </div>
      <button type="button" onClick={submit} disabled={pin.length < 4 || busy || disabled} className="btn btn-leaf mx-auto mt-4 flex w-full max-w-[16rem]">
        {busy ? "Checking…" : "Send PIN"}
      </button>
    </div>
  );
}
