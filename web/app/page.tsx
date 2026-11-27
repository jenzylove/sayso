import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { PROGRAM_ID } from "@/lib/site";

const STEPS = [
  {
    n: "1",
    title: "Her son sends money",
    body: "From abroad, he sends dollars to an account kept for his mum on Solana. Only he controls its rules: which POS agents she can pay, and how much a day.",
    tech: "Solana · Squads",
  },
  {
    n: "2",
    title: "At the POS, mum calls Sayso",
    body: "She says how much cash she wants and the agent's Sayso code. A voice reads back the agent's real bank name and the exact amount. She types her PIN.",
    tech: "ElevenLabs voice",
  },
  {
    n: "3",
    title: "Solana pays the agent",
    body: "The Sayso program pays only if her son approved this agent, it is under the daily limit, and this call has not paid before. Nobody types an amount.",
    tech: "Sayso program on Solana",
  },
  {
    n: "4",
    title: "The agent sees PAID and gives cash",
    body: "His phone shows PAID with the exact amount in seconds. He counts it out, then cashes out to his own bank account in naira.",
    tech: "PAJ cash out",
  },
];

const RULES = [
  { title: "Only agents her son approved", body: "Any other wallet is refused by Solana, even with the server's own key." },
  { title: "Only up to her daily limit", body: "Her son sets a limit per payment and per day. Above it, nothing moves." },
  { title: "Each call pays once", body: "\"Network failed, pay again\" does not work. A paid call can never pay twice." },
];

const PEOPLE = [
  { who: "Mum", does: "Calls one number from any phone, says the amount, types her PIN. Nothing to read or install.", href: "/demo", cta: "Try her call" },
  { who: "Her son", does: "Sends money from abroad, approves her POS agents once, sees every cash out with proof.", href: "/demo", cta: "Be the son" },
  { who: "The POS agent", does: "Registers his bank account once. Gets paid the exact amount, then cashes out in naira.", href: "/agent", cta: "Register as an agent" },
];

const TECH = [
  { name: "Solana", what: "Holds her money and enforces the rules. Payments confirm in seconds for a fraction of a cent." },
  { name: "Squads", what: "Her account. Her son owns it; the Sayso program can only spend inside his limits." },
  { name: "ElevenLabs", what: "The voice on the call. Speaks in a Nigerian voice, reads back names and amounts." },
  { name: "PAJ", what: "Turns the agent's USDC into naira in his own bank account, at the live rate." },
  { name: "Supabase", what: "Keeps the record of calls, agents and payouts for the son and the proof page." },
];

const FAQ = [
  { q: "Does Sayso hold her money?", a: "No. Her money sits in a Squads account on Solana that her son owns. Sayso can only ask it to pay, and it only pays agents her son approved, up to his limits." },
  { q: "What if the Sayso server is hacked?", a: "The server key has no power over her account. It can only call the Sayso program, which pays approved agents, under the limits, once per call. Everything else is refused by Solana. You can try it on the demo page with the real server key." },
  { q: "Can the agent change the amount?", a: "No. The agent's screen has no box for an amount. The amount comes only from what mum said on the call, confirmed with her PIN." },
  { q: "What if someone learns her PIN?", a: "They can spend at most the daily limit, and only at agents her son approved. Three wrong PINs in a row stop payments until her son unlocks them." },
  { q: "What if the agent hands over less cash?", a: "Sayso cannot stop that. The call tells her the exact amount to count before she leaves, and every payment is on record for her son." },
  { q: "Is this live?", a: "Yes. The demo runs on Solana devnet with test money, so anyone can try it free. The same program is deployed on Solana mainnet for real naira cash outs, which appear on the proof page as they happen." },
];

export default function Home() {
  return (
    <>
      <SiteHeader />

      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-16">
          <div>
            <p className="flex items-center gap-3 text-sm font-semibold text-ink-soft">
              <span className="h-px w-8 bg-ink-soft" /> For families sending money home
            </p>
            <h1 className="mt-5 font-display text-[2.7rem] leading-[1.14] sm:text-6xl sm:leading-[1.06] lg:text-[4.4rem]">
              She{" "}
              <span className="relative inline-block">
                says
                <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 120 16" fill="none" aria-hidden>
                  <path d="M4 4c30 12 82 12 112 0" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
                </svg>
              </span>{" "}
              the amount. The agent gets exactly that.
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink-soft">
              Sayso is a phone line for older people collecting cash at a POS stand. Mum calls, says how much she wants, and the agent is paid exactly that from the money her son sends. Nobody can type a different amount.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Link href="/demo" className="btn btn-palm">Try the live demo</Link>
              <a href="#how" className="font-semibold underline decoration-2 underline-offset-[6px]">How it works</a>
            </div>
            <div className="mt-12 flex items-center gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-paper-2">
                <ShieldIcon />
              </span>
              <p className="text-sm leading-snug text-ink-soft">
                Rules enforced on Solana, not by our server.
                <br />
                <Link href="/demo#hack" className="font-semibold text-ink underline underline-offset-4">Try to steal the money yourself</Link>
              </p>
            </div>
          </div>

          <HeroCards />
        </div>
      </section>

      {/* PROBLEM */}
      <Section id="problem" label="The problem" title="At a POS stand, the agent holds the screen.">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="tile p-6">
            <h3 className="font-display text-xl">He types the amount</h3>
            <p className="mt-2 text-ink-soft">She asks for ₦20,000. He keys ₦25,000 into the terminal. She cannot see it.</p>
            <div className="mt-6 rounded-2xl bg-ink p-4 text-paper-2">
              <p className="text-xs opacity-60">TERMINAL</p>
              <p className="mono-num mt-1 text-3xl">₦25,000</p>
            </div>
          </div>
          <div className="tile p-6">
            <h3 className="font-display text-xl">She only counts the cash</h3>
            <p className="mt-2 text-ink-soft">She gets ₦20,000 in her hand. The bank alert comes later, if she can read it at all.</p>
            <div className="mt-6 flex items-center justify-between rounded-2xl bg-paper p-4">
              <span className="text-sm text-ink-soft">Cash handed over</span>
              <span className="mono-num text-2xl">₦20,000</span>
            </div>
            <p className="mt-3 text-right text-sm font-semibold text-palm">₦5,000 gone</p>
          </div>
          <div className="tile p-6">
            <h3 className="font-display text-xl">And it is growing</h3>
            <p className="mono-num mt-4 text-4xl">₦52.26B</p>
            <p className="mt-1 text-ink-soft">lost to fraud in Nigeria in 2024, up from ₦17.67B in 2023.</p>
            <p className="mt-1 text-xs text-ink-faint">NIBSS 2024 fraud report</p>
            <p className="mono-num mt-5 text-4xl">26.37%</p>
            <p className="mt-1 text-ink-soft">of fraud incidents happened on POS channels.</p>
            <p className="mt-1 text-xs text-ink-faint">NIBSS fraud index</p>
          </div>
        </div>
      </Section>

      {/* HOW IT WORKS */}
      <Section id="how" label="How it works" title="Four steps. One phone call.">
        <div className="grid gap-4 md:grid-cols-2">
          {STEPS.map((s) => (
              <div key={s.n} className="tile flex h-full flex-col p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-ink font-display text-lg text-paper-2">{s.n}</span>
                  <span className="pill-label">{s.tech}</span>
                </div>
                <h3 className="mt-6 font-display text-2xl">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">{s.body}</p>
              </div>
          ))}
        </div>
      </Section>

      {/* SAFETY */}
      <Section id="safety" label="Why it cannot be cheated" title="Even if our server is hacked, her money cannot move.">
        <div className="grid gap-4 md:grid-cols-3">
          {RULES.map((r) => (
            <div key={r.title} className="tile p-6">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-leaf-soft text-leaf"><CheckIcon /></span>
              <h3 className="mt-5 font-display text-xl">{r.title}</h3>
              <p className="mt-2 text-ink-soft">{r.body}</p>
            </div>
          ))}
        </div>
        <div className="tile mt-4 flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h3 className="font-display text-2xl">Try to steal it yourself</h3>
            <p className="mt-1 max-w-xl text-ink-soft">We give you the real server key. Five attacks, each sent to Solana. Watch every one get refused, with the transaction to prove it.</p>
          </div>
          <Link href="/demo#hack" className="btn btn-palm shrink-0">Try to steal her money</Link>
        </div>
      </Section>

      {/* PEOPLE */}
      <Section id="people" label="Who it is for" title="Three people, one call.">
        <div className="grid gap-4 md:grid-cols-3">
          {PEOPLE.map((p) => (
            <div key={p.who} className="tile flex flex-col p-6">
              <h3 className="font-display text-2xl">{p.who}</h3>
              <p className="mt-2 flex-1 text-ink-soft">{p.does}</p>
              <Link href={p.href} className="mt-6 font-semibold underline underline-offset-4">{p.cta}</Link>
            </div>
          ))}
        </div>
      </Section>

      {/* TECH */}
      <Section id="tech" label="Built with" title="What each part does.">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {TECH.map((t) => (
            <div key={t.name} className="tile p-5">
              <h3 className="font-display text-lg">{t.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t.what}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-center text-sm text-ink-faint">
          Sayso program <span className="mono-num break-all">{PROGRAM_ID}</span> on Solana devnet and mainnet. <Link href="/proof" className="underline underline-offset-4">See the proof</Link>
        </p>
      </Section>

      {/* FAQ */}
      <Section id="faq" label="Questions" title="Honest answers.">
        <div className="mx-auto max-w-3xl">
          {FAQ.map((f) => (
            <details key={f.q} className="group tile mb-3 px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-display text-lg [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper text-lg transition group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-12 flex justify-center">
          <Link href="/demo" className="btn btn-palm">Try the live demo</Link>
        </div>
      </Section>

      <SiteFooter />
    </>
  );
}

function Section({ id, label, title, children }: { id: string; label: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-8 px-4 py-16 sm:px-6 sm:py-24">
      <div className="mb-10 text-center">
        <span className="pill-label">{label}</span>
        <h2 className="mx-auto mt-4 max-w-3xl font-display text-3xl leading-tight sm:text-5xl">{title}</h2>
      </div>
      {children}
    </section>
  );
}

/** The product's own screens, stacked like the payments reference: what one call looks like. */
function HeroCards() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="glow" />
      <p className="relative mb-3 text-right text-xs text-ink-faint">What one call looks like</p>
      <div className="relative grid gap-3 lg:pl-16">
        <div className="glass flex items-center justify-between gap-4 rounded-3xl p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl border border-rule bg-paper-2"><WalletIcon /></span>
            <div>
              <p className="text-sm text-ink-soft">Mum&apos;s money, from Tunde</p>
              <p className="mono-num text-lg font-medium">₦124,141</p>
            </div>
          </div>
          <span className="rounded-xl bg-ink px-3 py-2 text-xs font-semibold text-paper-2">On Solana</span>
        </div>

        <div className="glass rounded-3xl p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm text-ink-soft">
            <span className="h-2 w-2 animate-pulse rounded-full bg-palm" /> Sayso is speaking
          </div>
          <p className="mt-3 font-display text-xl leading-snug sm:text-2xl">
            &ldquo;Twenty thousand naira cash, plus two hundred fee, to Musa Ibrahim, Moniepoint. Type your PIN.&rdquo;
          </p>
          <div className="mt-5 flex items-center justify-between">
            <div className="flex gap-2" aria-label="PIN typed">
              {[0, 1, 2, 3].map((i) => <span key={i} className="h-3 w-3 rounded-full bg-ink" />)}
            </div>
            <span className="text-xs text-ink-faint">PIN on the keypad, never spoken</span>
          </div>
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-3">
          <div className="glass flex items-center justify-between rounded-3xl p-4 sm:p-5">
            <div>
              <p className="text-sm text-ink-soft">Agent&apos;s screen</p>
              <p className="mono-num text-lg font-medium">PAID ₦20,200</p>
            </div>
            <span className="rounded-full bg-leaf px-3 py-1.5 text-xs font-bold text-paper-2">PAID</span>
          </div>
          <div className="glass flex flex-col items-center justify-center rounded-3xl px-4 py-3 text-center">
            <span className="text-xs text-ink-soft">Wrong agent?</span>
            <span className="mt-1 rounded-full bg-palm-soft px-2.5 py-1 text-xs font-bold text-palm">REFUSED</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ShieldIcon() {
  return (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>);
}
function CheckIcon() {
  return (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>);
}
function WalletIcon() {
  return (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10h18M16 14.5h2" /></svg>);
}
