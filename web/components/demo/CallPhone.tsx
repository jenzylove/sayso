"use client";

import { ConversationProvider, useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatNaira } from "@/lib/core/format";
import { getAgent, getCall, sendPin, startCall, type AgentProfile, type ApiError, type CallState } from "@/lib/api-client";
import { usePoll } from "@/lib/usePoll";
import { Keypad } from "@/components/Keypad";
import { ErrorLine, ExplorerLink, Spinner } from "@/components/Notice";

type Caption = { id: number; who: "mum" | "sayso"; text: string };

export function CallPhone(props: { familyId: string | null; demoPin?: string; onPaid?: () => void }) {
  return (
    <ConversationProvider>
      <Phone {...props} />
    </ConversationProvider>
  );
}

function Phone({ familyId, demoPin, onPaid }: { familyId: string | null; demoPin?: string; onPaid?: () => void }) {
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [callId, setCallId] = useState<string | null>(null);
  const [state, setState] = useState<CallState | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [starting, setStarting] = useState(false);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinNote, setPinNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [quotedAgent, setQuotedAgent] = useState<AgentProfile | null>(null);
  const idRef = useRef(0);
  const paidRef = useRef(false);
  const capRef = useRef<HTMLDivElement>(null);

  const conversation = useConversation({
    onMessage: ({ message, role, source }) => {
      const who: Caption["who"] = (role ?? source) === "user" ? "mum" : "sayso";
      if (who === "sayso" && /\bpin\b/i.test(message)) setKeypadOpen(true);
      setCaptions((c) => [...c, { id: ++idRef.current, who, text: message }].slice(-12));
    },
    onError: (message: string) => setError({ code: "voice", message: `The voice line had a problem: ${message}` }),
  });
  const live = conversation.status === "connected" || conversation.status === "connecting";

  useEffect(() => {
    if (conversation.status !== "connected") return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [conversation.status]);

  useEffect(() => {
    capRef.current?.scrollTo({ top: capRef.current.scrollHeight, behavior: "smooth" });
  }, [captions]);

  const paid = state?.payout?.status === "confirmed";
  const failed = state?.payout?.status === "failed";

  usePoll(
    async () => {
      if (!callId) return;
      const r = await getCall(callId);
      if (r.ok) {
        setState(r.data);
        if (r.data.quote && !r.data.payout && !r.data.pinAccepted) setKeypadOpen(true);
        if (r.data.payout?.status === "confirmed" && !paidRef.current) {
          paidRef.current = true;
          setKeypadOpen(false);
          onPaid?.();
        }
      }
    },
    1500,
    Boolean(callId) && !paid && !failed,
  );

  const start = useCallback(async () => {
    if (!familyId) return;
    setError(null);
    setStarting(true);
    setCaptions([]);
    setState(null);
    setPinNote(null);
    setKeypadOpen(false);
    setSeconds(0);
    paidRef.current = false;
    try {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ audio: true });
        s.getTracks().forEach((t) => t.stop());
      } catch {
        setError({ code: "mic", message: "Sayso needs your microphone to hear you as mum. Allow it in your browser and call again." });
        return;
      }
      const r = await startCall(familyId);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setCallId(r.data.callId);
      conversation.startSession({
        conversationToken: r.data.conversationToken,
        connectionType: "webrtc",
        ...(r.data.dynamicVariables ? { dynamicVariables: r.data.dynamicVariables } : {}),
      });
    } finally {
      setStarting(false);
    }
  }, [familyId, conversation]);

  async function submitPin(pin: string) {
    if (!callId) return;
    setPinBusy(true);
    const r = await sendPin(callId, pin);
    setPinBusy(false);
    if (!r.ok) {
      setPinNote({ ok: false, text: r.error.message });
      return;
    }
    if (r.data.accepted) {
      setPinNote({ ok: true, text: "PIN accepted. Paying now." });
      // Tell the voice agent the keypad step is done so it calls pay. The PIN itself never goes to the voice.
      try {
        conversation.sendUserMessage("I have typed my PIN");
      } catch {}
      setKeypadOpen(false);
    } else if (r.data.locked) {
      setPinNote({ ok: false, text: "Three wrong PINs. Payments are locked until her son unlocks them." });
      setKeypadOpen(false);
    } else {
      const left = Math.max(0, 3 - r.data.failures);
      setPinNote({ ok: false, text: `Wrong PIN. ${left} ${left === 1 ? "try" : "tries"} left before payments lock.` });
    }
  }

  const q = state?.quote;
  const quotedCode = q?.agentCode;
  useEffect(() => {
    if (!quotedCode || quotedAgent?.code === quotedCode) return;
    getAgent(quotedCode).then((r) => r.ok && setQuotedAgent(r.data));
  }, [quotedCode, quotedAgent?.code]);
  const agentLabel = q?.agentName ?? (quotedAgent && quotedAgent.code === quotedCode ? quotedAgent.accountName ?? quotedAgent.displayName : quotedCode);
  const bankLabel = q?.bankName ?? (quotedAgent && quotedAgent.code === quotedCode ? quotedAgent.bankName : undefined);
  const mm = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="mx-auto w-full max-w-[24rem]">
      {/* the phone */}
      <div className="relative overflow-hidden rounded-[2.6rem] bg-[#11132e] p-3 text-[#f4ecdc] shadow-[var(--shadow)] ring-1 ring-black/10">
        <div className="relative flex min-h-[34rem] flex-col overflow-hidden rounded-[2rem] bg-[radial-gradient(120%_70%_at_50%_0%,#252a6b_0%,#11132e_70%)] px-5 pb-5 pt-4">
          <div className="mx-auto mb-4 h-5 w-24 rounded-full bg-black/60" aria-hidden />
          <div className="text-center">
            <p className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-[#f4ecdc]/60">
              {conversation.status === "connected" ? `On call · ${mm}` : conversation.status === "connecting" ? "Connecting" : "Sayso"}
            </p>
            <p className="mt-1 font-display text-3xl">{paid ? "Paid" : live ? "Sayso" : "Call Sayso"}</p>
            <p className="text-sm text-[#f4ecdc]/60">
              {conversation.status === "connected" ? (conversation.isSpeaking ? "Sayso is speaking" : "Listening to you") : conversation.status === "connecting" ? "Opening the line" : "Speak as mum. Say how much cash, and the agent's code."}
            </p>
          </div>

          {/* captions */}
          <div ref={capRef} className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1" style={{ maxHeight: "15rem" }} aria-live="polite">
            {captions.length === 0 && live && (
              <p className="pt-6 text-center text-[#f4ecdc]/50">
                <Spinner className="mr-2 text-[#ff8a5c]" />
                Waiting for the first words
              </p>
            )}
            {captions.map((c) => (
              <div key={c.id} className={`word-in max-w-[88%] ${c.who === "mum" ? "ml-auto text-right" : ""}`}>
                <p className="font-mono text-[0.6rem] uppercase tracking-widest text-[#f4ecdc]/45">{c.who === "mum" ? "You, as mum" : "Sayso"}</p>
                <p className={`font-display text-[1.15rem] leading-snug ${c.who === "mum" ? "text-[#ff9a70]" : ""}`}>{c.text}</p>
              </div>
            ))}
          </div>

          {/* keypad or controls */}
          {keypadOpen && live && !paid ? (
            <div className="rise mt-4 border-t border-white/10 pt-4 text-[#f4ecdc]">
              <p className="mb-3 text-center text-sm text-[#f4ecdc]/70">
                Type mum&apos;s PIN here. It goes to Sayso&apos;s server, never to the voice.
                {demoPin ? (
                  <>
                    {" "}
                    Her demo PIN is <span className="font-mono font-bold text-[#f5c451]">{demoPin}</span>.
                  </>
                ) : null}
              </p>
              <Keypad onSubmit={submitPin} busy={pinBusy} />
            </div>
          ) : null}

          {pinNote && (
            <p className={`mt-3 text-center text-sm font-semibold ${pinNote.ok ? "text-[#4fd38b]" : "text-[#ff9a70]"}`} role="status">
              {pinNote.text}
            </p>
          )}

          <div className="mt-5 flex items-center justify-center gap-6">
            {live ? (
              <>
                {!keypadOpen && !paid && (
                  <button type="button" onClick={() => setKeypadOpen(true)} className="grid h-14 w-14 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Show keypad">
                    <KeypadIcon />
                  </button>
                )}
                <button type="button" onClick={() => conversation.endSession()} className="grid h-16 w-16 place-items-center rounded-full bg-[#e0452b] text-white" aria-label="End call">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" style={{ transform: "rotate(135deg)" }} aria-hidden>
                    <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
                  </svg>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={start}
                disabled={!familyId || starting}
                className="relative grid h-16 w-16 place-items-center rounded-full bg-[#2fae66] text-white disabled:opacity-40"
                aria-label="Call Sayso as mum"
              >
                {familyId && !starting && <span className="ring absolute inset-0 rounded-full bg-[#2fae66]/50" aria-hidden />}
                {starting ? (
                  <Spinner />
                ) : (
                  <svg className="relative" width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
                  </svg>
                )}
              </button>
            )}
          </div>
          {!familyId && <p className="mt-3 text-center text-sm text-[#f4ecdc]/60">Do step 1 first, so mum has an account.</p>}
        </div>
      </div>

      {/* live status strip, read from the server */}
      <div className="mt-5 space-y-3" aria-live="polite">
        {error && <ErrorLine error={error} what="The call could not go on" />}
        {callId && (
          <ol className="space-y-2 text-[0.98rem]">
            <StatusRow done={Boolean(q)} active={!q} label={q ? "Quote" : "Waiting for a quote"}>
              {q ? (
                <>
                  <span className="mono-num font-bold">{formatNaira(q.cashNaira)}</span> cash plus{" "}
                  <span className="mono-num">{formatNaira(q.feeNaira)}</span> fee
                  {agentLabel ? <> to {agentLabel}</> : null}
                  {bankLabel ? <>, {bankLabel}</> : null}
                </>
              ) : (
                "Say an amount and an agent code."
              )}
            </StatusRow>
            {q && (
              <StatusRow done={Boolean(state?.payout || state?.pinAccepted)} active={!state?.payout && !state?.pinAccepted} label="PIN">
                {state?.payout || state?.pinAccepted ? "Accepted on the server." : "Waiting for mum's PIN on the keypad."}
              </StatusRow>
            )}
            {state?.payout && (
              <StatusRow done={paid} active={!paid && !failed} failed={failed} label={paid ? "Paid on Solana" : failed ? "Not paid" : "Paying"}>
                {paid ? <ExplorerLink href={state.payout.explorerUrl}>See the payment</ExplorerLink> : failed ? state.payout.error ?? "The payment failed." : "Sending to Solana."}
              </StatusRow>
            )}
          </ol>
        )}
      </div>
    </div>
  );
}

function StatusRow({ done, active, failed, label, children }: { done: boolean; active: boolean; failed?: boolean; label: string; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full ${failed ? "bg-palm" : done ? "bg-leaf" : "bg-rule-strong"} ${active ? "pulse-dot" : ""}`}
        aria-hidden
      >
        {done && (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
            <path d="m4 12.5 5 5L20 6.5" stroke="var(--paper)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      <span>
        <strong className="mr-1 font-semibold">{label}.</strong>
        <span className="text-ink-soft">{children}</span>
      </span>
    </li>
  );
}

function KeypadIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      {[5, 12, 19].flatMap((y) => [5, 12, 19].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.2" />))}
    </svg>
  );
}
