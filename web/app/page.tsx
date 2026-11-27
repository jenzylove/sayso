import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SampleCall } from "@/components/landing/SampleCall";
import { PosTrick } from "@/components/landing/PosTrick";
import { HowDiagram } from "@/components/landing/HowDiagram";
import { Reveal } from "@/components/landing/Reveal";

const NUMBERS = [
  { big: "₦52.26B", text: "lost to fraud by Nigerian financial institutions in 2024, up from ₦17.67B the year before.", source: "NIBSS 2024 fraud report" },
  { big: "95%", text: "rise in POS related fraud in the last quarter of 2024.", source: "FITC Q4 2024" },
  { big: "26.37%", text: "of fraud incidents happened on POS channels.", source: "NIBSS fraud index" },
  { big: "$2.84B", text: "lost to crypto scams by Americans over 60 in 2024, the most of any age group.", source: "FBI IC3 2024" },
];

const ATTACKS = [
  { title: "Send her money to an attacker", why: "The address is not on her son's list." },
  { title: "Take more than her son allows", why: "Each payment has a most, and each day has a cap. Both are on chain." },
  { title: "Replay a call that already paid", why: "Each call can pay once. The second try fails." },
  { title: "Pay an agent the son never approved", why: "New agents wait for the son's yes." },
  { title: "Empty the whole account", why: "The server key is not a member of her account at all." },
];

const PEOPLE = [
  {
    who: "Mum",
    line: "Any phone, even a basic one. She calls, says the amount, and presses her PIN. Nothing to read, nothing to install.",
    tone: "text-palm",
  },
  {
    who: "Her son",
    line: "He sends dollars to her account on Solana, sets a daily cap, approves each new agent once, and sees every cash out.",
    tone: "text-indigo",
  },
  {
    who: "The POS agent",
    line: "He registers with his bank account, gets a short code, and sees PAID with the exact amount before he counts the cash.",
    tone: "text-leaf",
  },
];

const FAQ = [
  {
    q: "Does Sayso hold my money?",
    a: "No. Mum's money sits in a Squads smart account on Solana that her son owns. Sayso can only ask that account to pay, and the account only pays agents her son approved, up to his daily cap.",
  },
  {
    q: "What if the Sayso server is hacked?",
    a: "The server key has no power over her account. It can only call the Sayso program, which pays approved agents, up to the cap, once per call. Anything else is refused by Solana itself. You can try it yourself on the demo page, with the real server key.",
  },
  {
    q: "Can the agent change the amount?",
    a: "No. The agent's page has no box for an amount. The amount comes only from what mum said on the call and confirmed with her PIN.",
  },
  {
    q: "What if someone learns her PIN?",
    a: "They can spend at most the daily cap, and only at agents her son approved. Three wrong PINs in a row stop payments until her son unlocks them.",
  },
  {
    q: "What if the agent hands over less cash than he was paid?",
    a: "Sayso cannot stop that. The call tells her the exact amount to count before she leaves, and every payment is on record for her son to see.",
  },
  {
    q: "Is this live?",
    a: "Yes, on Solana devnet, with test money, right now on the demo page. Devnet moves no naira. Real naira cash outs at real POS agents are listed on the proof page as they happen, and only those.",
  },
  {
    q: "Why Solana?",
    a: "Payments confirm in seconds for a tiny fee, so the agent sees PAID while mum is still standing at his stand. And the rules that protect her live on chain, where neither Sayso nor the agent can bend them.",
  },
];

export default function Home() {
  return (
    <>
      <div className="adire relative">
        <SiteHeader />
        {/* HERO */}
        <section className="relative mx-auto grid max-w-6xl gap-12 px-4 pb-20 pt-8 sm:px-6 md:grid-cols-[1.1fr_1fr] md:gap-16 md:pb-28 md:pt-16">
          <div className="rise">
            <p className="eyebrow mb-5">Cash at the POS stand, paid by voice</p>
            <h1 className="font-display text-[2.35rem] leading-[1.04] tracking-tight sm:text-6xl md:text-[4.1rem]">
              Mama asked for <span className="text-palm">₦20,000</span>. The agent keyed ₦25,000, and she never saw the screen.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft sm:text-xl">
              With Sayso she calls a number and says the amount. The agent gets exactly that, and nobody else can type it.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/demo" className="btn btn-palm">
                <PhoneIcon /> Call as mum
              </Link>
              <Link href="/demo#hack" className="btn btn-ghost">
                Try to steal her money
              </Link>
            </div>
            <p className="mt-4 text-sm text-ink-faint">Live on Solana devnet with test money. Takes about a minute.</p>
          </div>
          <div className="rise md:pt-6" style={{ animationDelay: "0.25s" }}>
            <SampleCall />
          </div>
        </section>
      </div>

      {/* THE TRICK */}
      <section className="relative overflow-hidden bg-paper-2 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <p className="eyebrow">The POS trick</p>
            <h2 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] sm:text-5xl">
              The screen faces him. The money leaves her account. She only sees the cash.
            </h2>
          </Reveal>
          <div className="mt-16">
            <PosTrick />
          </div>
          <Reveal className="mx-auto mt-14 max-w-2xl text-center text-lg text-ink-soft">
            It happens to older women, to anyone in a hurry, to anyone who cannot read the small screen. The bank alert comes later, if it comes at all.
          </Reveal>
        </div>
      </section>

      {/* HOW */}
      <section id="how" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <p className="eyebrow">How Sayso works</p>
          <h2 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] sm:text-5xl">
            The amount comes from her voice. The rules live on Solana.
          </h2>
        </Reveal>
        <div className="mt-16">
          <HowDiagram />
        </div>
        <Reveal className="mt-16 grid gap-6 border-t border-rule pt-8 text-ink-soft md:grid-cols-2">
          <p>
            Mum&apos;s money is USDC in a Squads smart account that her son owns. The only thing allowed to spend from it is the Sayso program, and only up to a daily cap, only to the agents her son approved.
          </p>
          <p>
            The voice agent never decides anything. Code checks her PIN, the quote and the agent; Solana enforces the cap and the list; her son approves every new agent once.
          </p>
        </Reveal>
      </section>

      {/* BREAK IT */}
      <section id="break" className="relative overflow-hidden bg-indigo-deep py-20 text-on-indigo sm:py-28">
        <div className="adire-band absolute inset-0 opacity-50" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <p className="font-mono text-xs uppercase tracking-[0.14em] opacity-70">Try to break it</p>
            <h2 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] sm:text-5xl">
              We give you the server&apos;s key. Try to take her money.
            </h2>
            <p className="mt-5 max-w-2xl text-lg opacity-80">
              Each button sends a real transaction to Solana, signed with the real Sayso server key. Solana refuses it, and you get the error and the link to prove it.
            </p>
          </Reveal>
          <ol className="mt-12">
            {ATTACKS.map((a, i) => (
              <Reveal key={a.title} delay={i * 90}>
                <li className="grid grid-cols-[2.5rem_1fr] items-baseline gap-x-3 border-t border-on-indigo/15 py-5 sm:grid-cols-[3.5rem_1fr_auto]">
                  <span className="font-mono text-sm opacity-60">0{i + 1}</span>
                  <div>
                    <p className="font-display text-2xl sm:text-3xl">{a.title}</p>
                    <p className="mt-1 opacity-70">{a.why}</p>
                  </div>
                  <span className="col-start-2 mt-3 inline-block w-fit -rotate-6 rounded border-2 border-[#ff8a5c] px-2 py-0.5 font-mono text-xs font-bold uppercase tracking-widest text-[#ff8a5c] sm:col-start-3 sm:mt-0">
                    Refused
                  </span>
                </li>
              </Reveal>
            ))}
          </ol>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/demo#hack" className="btn bg-[#ff8a5c] text-[#1a1030]">
              Try it yourself
            </Link>
            <Link href="/proof" className="btn text-on-indigo shadow-[inset_0_0_0_2px_rgba(244,236,220,0.4)]">
              See every refusal so far
            </Link>
          </div>
        </div>
      </section>

      {/* WHO */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <p className="eyebrow">Who it is for</p>
          <h2 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] sm:text-5xl">Three people, one call.</h2>
        </Reveal>
        <div className="mt-14 grid gap-12 md:grid-cols-3 md:gap-10">
          {PEOPLE.map((p, i) => (
            <Reveal key={p.who} delay={i * 120}>
              <p className={`font-display text-5xl ${p.tone}`}>{p.who}</p>
              <p className="mt-4 text-lg leading-relaxed text-ink-soft">{p.line}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-14">
          <Link href="/agent" className="font-semibold text-indigo underline decoration-2 underline-offset-4 hover:text-palm">
            Are you a POS agent? Register and get your code
          </Link>
        </Reveal>
      </section>

      {/* NUMBERS */}
      <section className="bg-paper-2 py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <p className="eyebrow">Why now</p>
            <h2 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] sm:text-5xl">POS fraud is growing, and older people lose the most.</h2>
          </Reveal>
          <div className="mt-14 grid gap-x-12 gap-y-12 sm:grid-cols-2">
            {NUMBERS.map((n, i) => (
              <Reveal key={n.big} delay={i * 90} className="border-t-2 border-ink pt-5">
                <p className="mono-num text-5xl font-bold tracking-tight sm:text-6xl">{n.big}</p>
                <p className="mt-3 max-w-sm text-lg text-ink-soft">{n.text}</p>
                <p className="eyebrow mt-3">Source: {n.source}</p>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-14 max-w-2xl text-ink-soft">
            In November 2025 the POS operators&apos; association told the House of Representatives that the POS ecosystem is at a &ldquo;critical emergency point&rdquo; (AllAfrica, Nov 25 2025). Agent cash networks work the same way in Kenya, Ghana, India, the Philippines and Brazil. We prove it in Nigeria first.
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-4 py-20 sm:px-6 sm:py-28">
        <Reveal>
          <p className="eyebrow">Honest answers</p>
          <h2 className="mt-3 font-display text-4xl leading-[1.08] sm:text-5xl">Questions people ask</h2>
        </Reveal>
        <div className="mt-10">
          {FAQ.map((f) => (
            <details key={f.q} className="group border-t border-rule py-5 last:border-b">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 font-display text-xl sm:text-2xl [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper-2 text-lg transition group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-3xl text-lg leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 sm:flex-row">
          <Link href="/demo" className="btn btn-palm">
            <PhoneIcon /> Call as mum
          </Link>
          <Link href="/proof" className="btn btn-ghost">
            See the proof
          </Link>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}

function PhoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
    </svg>
  );
}
