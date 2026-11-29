import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { HeroCall } from "@/components/landing/HeroCall";
import { PosTrick } from "@/components/landing/PosTrick";
import { InView } from "@/components/landing/InView";
import { PROGRAM_ID } from "@/lib/site";

const STEPS = [
  { who: "Her son, abroad", title: "Sends money and sets the rules", body: "He tops up an account kept for his mum on Solana. Only he decides which POS agents she can pay and how much a day.", tech: "Solana · Squads" },
  { who: "Mum, at the POS", title: "Calls Sayso and says the amount", body: "No card handed over, no PIN told to anyone. She says \"I want twenty thousand, the code is MUSA.\" A voice reads back the agent's real bank name and the exact amount. She types her PIN on her own keypad.", tech: "ElevenLabs voice" },
  { who: "Solana", title: "Pays only what she said", body: "The Sayso program pays only an agent her son approved, only under his limit, and only once per call. Nobody types an amount.", tech: "Sayso program" },
  { who: "The POS agent", title: "Sees PAID, counts out her cash", body: "His phone shows PAID with the exact amount in seconds, final on Solana: no fake alert, no reversal. Then it goes to his own bank account in naira by itself.", tech: "PAJ cash out" },
];

const RULES = [
  { n: "01", title: "Only agents her son approved", body: "Any other wallet is refused by Solana, even when the request comes from our own server key." },
  { n: "02", title: "Only up to his limits", body: "A most per payment and a most per day. Above it, nothing moves." },
  { n: "03", title: "Each call pays once", body: "\"Network failed, pay again\" does not work. A paid call can never pay twice." },
];

const TECH = [
  { name: "Solana", what: "Holds her money and enforces the rules; payments confirm in seconds." },
  { name: "Squads", what: "Her account. Her son owns it; Sayso can only spend inside his limits." },
  { name: "ElevenLabs", what: "The voice on the call, in a Nigerian voice." },
  { name: "PAJ", what: "Turns the agent's dollars into naira in his own bank, at the live rate." },
  { name: "Supabase", what: "Keeps the record of calls, agents and payouts." },
];

const FAQ = [
  { q: "Does Sayso hold her money?", a: "No. Her money sits in a Squads account on Solana that her son owns. Sayso can only ask it to pay, and it only pays agents her son approved, within his limits." },
  { q: "What if the Sayso server is hacked?", a: "The server key has no power over her account. It can only ask the Sayso program to pay approved agents, under the limits, once per call. Everything else is refused by Solana. Try it on the demo page with the real server key." },
  { q: "Can the agent change the amount?", a: "No. His screen has no box for an amount. The amount comes only from what mum said, confirmed with her PIN." },
  { q: "What if someone learns her PIN?", a: "They can spend at most the daily limit, and only at agents her son approved. Three wrong PINs stop payments until her son unlocks them." },
  { q: "What if the agent hands her less cash?", a: "Sayso cannot stop that, and we do not pretend it can. But it is no longer hidden: the call tells her the exact amount to count, it happens in her hand in front of people, and the payment is on record for her son to dispute. Keying a bigger amount on a screen she cannot see is no longer possible." },
  { q: "Why would the agent sign up?", a: "The most common scam against POS agents is the fake credit alert and the reversal. A Sayso payment is final on Solana before he hands over cash, so it cannot be faked or reversed. Registering takes him two minutes, once." },
  { q: "Why not just use her bank app?", a: "If she can use her bank app comfortably, she does not need Sayso. Sayso is for people who cannot, which is why they hand their card and PIN to strangers today." },
  { q: "Is there a phone number?", a: "Not yet. Today the call runs in the browser, on the demo page and on her own call page. A real phone number is next." },
  { q: "Is this live?", a: "Yes. The demo runs on Solana devnet with test money, so anyone can try it free. The same program is on Solana mainnet for real naira cash outs, shown on the proof page as they happen." },
];

export default function Home() {
  return (
    <>
      {/* HERO: restraint, one composed object */}
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid min-h-[calc(100svh-5rem)] items-center gap-16 pb-10 pt-6 lg:grid-cols-[1fr_1fr] lg:pt-0">
          <div>
            <p className="flex items-center gap-3 text-[0.95rem] font-medium text-ink-soft">
              <span className="h-px w-7 bg-ink-soft" /> For families sending money home
            </p>
            <h1 className="mt-6 font-display text-[3.4rem] leading-[1.02] sm:text-7xl lg:text-[5.2rem]">
              Cash, just<br />
              <span className="relative inline-block">
                say
                <svg className="absolute -bottom-3 left-[8%] w-[84%]" viewBox="0 0 100 14" fill="none" aria-hidden>
                  <path d="M3 3c26 11 68 11 94 0" stroke="currentColor" strokeWidth="6.5" strokeLinecap="round" />
                </svg>
              </span>{" "}
              it.
            </h1>
            <p className="mt-8 max-w-md text-[1.2rem] leading-relaxed text-ink-soft">
              No card handed over. No PIN said out loud. No screen to read. Mum calls Sayso at a POS stand and says the amount. The agent is paid exactly that, from the money her son sends, before he hands her the cash.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-7">
              <Link href="/demo" className="btn btn-palm">Call as mum</Link>
              <Link href="/demo#hack" className="font-semibold underline decoration-2 underline-offset-[7px]">Try to steal her money</Link>
            </div>
          </div>
          <HeroCall />
        </div>
        <div className="flex flex-col gap-6 border-t border-rule py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-ink text-paper-2">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>
            </span>
            <p className="leading-snug text-ink-soft">
              Try it now: no wallet, test money, about a minute.
              <br />
              <span className="font-semibold text-ink">Her son&apos;s rules are enforced on Solana.</span>
            </p>
          </div>
          <p className="font-semibold">Solana <span className="text-ink-faint">/</span> ElevenLabs <span className="text-ink-faint">/</span> PAJ</p>
        </div>
      </section>

      {/* 01 THE MOMENT */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
        <InView className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div className="up">
            <Kicker n="01" label="The moment" />
            <h2 className="mt-4 font-display text-4xl leading-[1.08] sm:text-5xl">She hands a stranger her card and her PIN.</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">
              In Nigeria most cash comes from a POS agent: a person with a card machine at a street stand. Mum gives him her bank card, tells him her PIN, and asks for ₦20,000. He keys ₦25,000 on a screen she cannot see. The bank alert comes later, if she can read it at all.
            </p>
            <dl className="mt-10 grid max-w-md grid-cols-2 gap-8">
              <div>
                <dt className="font-display text-3xl">₦52.26B</dt>
                <dd className="mt-1 text-sm text-ink-soft">lost to fraud in Nigeria in 2024, up from ₦17.67B. <span className="text-ink-faint">NIBSS</span></dd>
              </div>
              <div>
                <dt className="font-display text-3xl">26.37%</dt>
                <dd className="mt-1 text-sm text-ink-soft">of fraud incidents happened on POS channels. <span className="text-ink-faint">NIBSS fraud index</span></dd>
              </div>
            </dl>
          </div>
          <div className="up rounded-[2rem] bg-paper-2 p-6 sm:p-10">
            <PosTrick />
          </div>
        </InView>
      </section>

      {/* 02 HOW IT WORKS: a timeline that draws itself */}
      <section id="how" className="scroll-mt-6 border-t border-rule">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-24 sm:px-6 sm:py-32 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="lg:sticky lg:top-10 lg:self-start">
            <Kicker n="02" label="With Sayso" />
            <h2 className="mt-4 font-display text-4xl leading-[1.08] sm:text-5xl">Now she just says it.</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">One phone call connects three people. Each step is done by a part that cannot be talked out of the rules.</p>
            <Link href="/demo" className="btn btn-palm mt-8">Play the call yourself</Link>
          </div>
          <InView as="ol" className="relative">
            <span className="timeline-line ring-warm absolute bottom-6 left-[1.15rem] top-6 w-[3px] rounded-full" aria-hidden />
            {STEPS.map((s, i) => (
              <li key={s.title} className="up relative pb-10 pl-16 last:pb-0">
                <span className="absolute left-0 top-0 grid h-10 w-10 place-items-center rounded-full bg-paper-2 font-display text-lg shadow-[var(--shadow)] ring-4 ring-paper">{i + 1}</span>
                <p className="text-sm font-semibold uppercase tracking-wide text-palm">{s.who}</p>
                <h3 className="mt-1 font-display text-2xl">{s.title}</h3>
                <p className="mt-2 max-w-lg leading-relaxed text-ink-soft">{s.body}</p>
                <span className="pill-label mt-3">{s.tech}</span>
              </li>
            ))}
          </InView>
        </div>
      </section>

      {/* 03 SAFE BY DESIGN */}
      <section className="wash-night">
        <InView className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
          <div className="up max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-white/60">03 · Safe by design</p>
            <h2 className="mt-4 font-display text-4xl leading-[1.08] sm:text-6xl">Even if our server is hacked, her money stays put.</h2>
          </div>
          <div className="mt-14 grid gap-10 md:grid-cols-3">
            {RULES.map((r) => (
              <div key={r.n} className="up border-t border-white/20 pt-6">
                <p className="font-display text-5xl text-white/25">{r.n}</p>
                <h3 className="mt-3 font-display text-2xl">{r.title}</h3>
                <p className="mt-2 text-white/70">{r.body}</p>
              </div>
            ))}
          </div>
          <div className="up mt-16 flex flex-col items-start gap-5 rounded-[2rem] bg-white/10 p-7 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:p-9">
            <div>
              <h3 className="font-display text-2xl sm:text-3xl">Try to steal it yourself.</h3>
              <p className="mt-2 max-w-xl text-white/70">We hand you the real server key. Five attacks, each sent to Solana. Watch every one get refused, with the transaction to prove it.</p>
            </div>
            <Link href="/demo#hack" className="btn shrink-0 bg-white text-[#120d1c] hover:-translate-y-0.5">Try to steal her money</Link>
          </div>
        </InView>
      </section>

      {/* 04 MADE FOR FAMILIES */}
      <section className="wash-warm">
        <InView className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
          <div className="up max-w-2xl">
            <Kicker n="04" label="Made for families" />
            <h2 className="mt-4 font-display text-4xl leading-[1.08] sm:text-5xl">For the people who send money home, and the mums who collect it.</h2>
          </div>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            <Person initial="T" name="Tunde, in London" role="The son" quote="I send Mama money every month. Now I approve her POS agents once, set a daily limit, and see every cash out." href="/demo" cta="Set up an account for mum" />
            <Person initial="A" name="Mama Ada, in Enugu" role="Mum" quote="I don't read the small screen. I just call, say how much I want, and type my PIN." href="/demo" cta="Try her call" />
            <Person initial="M" name="Musa, POS agent" role="The agent" quote="My phone shows PAID with the exact amount before I count the cash. No arguments, no reversals." href="/agent" cta="Register as an agent" />
          </div>
          <p className="up mt-6 text-sm text-ink-faint">Example people, to show who Sayso is for.</p>
        </InView>
      </section>

      {/* BUILT WITH */}
      <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
        <Kicker n="05" label="Built with" />
        <div className="mt-8 grid border-t border-rule sm:grid-cols-2 lg:grid-cols-5">
          {TECH.map((t) => (
            <div key={t.name} className="border-b border-rule py-6 pr-6 lg:border-b-0">
              <h3 className="font-display text-xl">{t.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{t.what}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-ink-faint">
          Sayso program <span className="mono-num break-all text-ink-soft">{PROGRAM_ID}</span> on Solana devnet and mainnet · <Link href="/proof" className="underline underline-offset-4">See the proof</Link>
        </p>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-rule">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-24 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <Kicker n="06" label="Questions" />
            <h2 className="mt-4 font-display text-4xl leading-[1.08] sm:text-5xl">Honest answers.</h2>
          </div>
          <div>
            {FAQ.map((f) => (
              <details key={f.q} className="group border-b border-rule py-5 first:border-t">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-display text-xl [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper-2 text-xl transition group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CLOSING */}
      <section className="px-4 pb-24 sm:px-6">
        <div className="wash-warm mx-auto max-w-6xl rounded-[2.5rem] border border-rule bg-paper-2 px-6 py-16 text-center sm:px-12 sm:py-20">
          <h2 className="mx-auto max-w-3xl font-display text-4xl leading-[1.08] sm:text-6xl">Give her a line she can trust.</h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-ink-soft">Set up her account, make the call, and watch the agent get paid. About a minute, free, on test money.</p>
          <Link href="/demo" className="btn btn-palm mt-9">Try the live demo</Link>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}

function Kicker({ n, label }: { n: string; label: string }) {
  return (
    <p className="flex items-center gap-3 text-sm font-semibold uppercase tracking-[0.18em] text-ink-soft">
      <span className="warm-text">{n}</span>
      <span className="h-px w-8 bg-rule-strong" />
      {label}
    </p>
  );
}

function Person({ initial, name, role, quote, href, cta }: { initial: string; name: string; role: string; quote: string; href: string; cta: string }) {
  return (
    <div className="up flex flex-col rounded-[2rem] bg-paper-2 p-7 shadow-[var(--shadow)]">
      <div className="flex items-center gap-3">
        <span className="ring-warm grid h-12 w-12 place-items-center rounded-full font-display text-xl text-white">{initial}</span>
        <div>
          <p className="font-display text-lg leading-tight">{name}</p>
          <p className="text-sm text-ink-soft">{role}</p>
        </div>
      </div>
      <p className="mt-6 flex-1 text-lg leading-relaxed">&ldquo;{quote}&rdquo;</p>
      <Link href={href} className="mt-6 font-semibold underline decoration-2 underline-offset-4">{cta}</Link>
    </div>
  );
}
