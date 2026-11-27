import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ProofClient } from "./ProofClient";

export const metadata: Metadata = {
  title: "Sayso proof: refusals, drills and real cash outs",
  description: "Every theft attempt Solana refused, the POS trick drills, and real naira cash outs with their references.",
};

export default function ProofPage() {
  return (
    <>
      <div className="adire">
        <SiteHeader />
        <header className="mx-auto max-w-6xl px-4 pb-6 pt-10 sm:px-6 sm:pt-16">
          <p className="eyebrow">Proof</p>
          <h1 className="mt-4 max-w-4xl font-display text-[2.6rem] leading-[1.03] sm:text-7xl">Do not trust us. Check Solana.</h1>
          <p className="mt-5 max-w-2xl text-lg text-ink-soft">
            Everything on this page is read live from the server and links to the chain. Nothing here is typed in by hand.
          </p>
          <Link href="/demo#hack" className="btn btn-palm mt-8">
            Try to steal her money yourself
          </Link>
        </header>
      </div>
      <ProofClient />
      <SiteFooter />
    </>
  );
}
