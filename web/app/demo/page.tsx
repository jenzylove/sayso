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
      <div className="adire">
        <SiteHeader />
        <header className="mx-auto max-w-6xl px-4 pb-4 pt-10 sm:px-6 sm:pt-16">
          <p className="eyebrow">The one minute demo · Solana devnet, test money</p>
          <h1 className="mt-4 max-w-4xl font-display text-[2.6rem] leading-[1.03] sm:text-7xl">
            Be the son. Be mum. Be the agent. Then be the thief.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-soft">
            Everything here is real: real Solana transactions, a real voice call, the real server key. Only the money is test money, so no naira moves.
          </p>
        </header>
      </div>
      <DemoClient />
      <SiteFooter />
    </>
  );
}
