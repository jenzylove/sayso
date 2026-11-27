import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { DemoClient } from "./DemoClient";

export const metadata: Metadata = {
  title: "Try Sayso: call as mum, then try to steal her money",
  description: "One minute on Solana devnet: become the son, call as mum, watch the POS agent get paid, then try to break it.",
};

export default function DemoPage() {
  return (
    <>
      <SiteHeader />
      <header className="mx-auto max-w-6xl px-4 pb-6 pt-8 sm:px-6 sm:pt-14">
        <span className="pill-label">Live demo · Solana devnet · test money</span>
        <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.05] sm:text-6xl">See a full cash out in about a minute.</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-soft">
          Sayso has three people: a mum at a POS stand, her son who sends the money, and the POS agent who gives her cash.
          Here you play each of them in turn, on real Solana transactions with test money. No naira moves and no wallet is needed.
        </p>
        <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["1", "Set up mum's account", "As her son: create her account with test money and one approved agent."],
            ["2", "Call as mum", "Talk to Sayso, ask for cash, type her PIN on the keypad."],
            ["3", "Watch the agent's phone", "See PAID with the exact amount the moment it confirms."],
            ["4", "Try to steal it", "Use the real server key to attack her account. Solana refuses."],
          ].map(([n, t, d]) => (
            <li key={n} className="tile p-5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-ink font-display text-paper-2">{n}</span>
              <p className="mt-3 font-display text-lg">{t}</p>
              <p className="mt-1 text-sm text-ink-soft">{d}</p>
            </li>
          ))}
        </ol>
      </header>
      <DemoClient />
      <SiteFooter />
    </>
  );
}
