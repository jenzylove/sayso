import Link from "next/link";
import { Wordmark } from "./Wordmark";
import { PROGRAM_ID, GITHUB_URL } from "@/lib/site";
import { explorerAddress } from "@/lib/api-client";

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-indigo-deep text-on-indigo">
      <div className="adire-band absolute inset-0 opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-16 sm:px-6">
        <p className="max-w-3xl font-display text-[2rem] leading-[1.1] sm:text-5xl">
          She says the amount. The agent gets exactly that.
        </p>
        <div className="mt-12 grid gap-10 text-[0.95rem] sm:grid-cols-3">
          <div>
            <Wordmark className="text-3xl" />
            <p className="mt-3 max-w-xs opacity-75">
              Cash at any POS stand, paid from a phone call. Her money stays in an account her son owns on Solana.
            </p>
          </div>
          <ul className="space-y-2">
            <li className="font-mono text-xs uppercase tracking-[0.14em] opacity-60">Product</li>
            <li><Link className="hover:underline" href="/demo">Call as mum</Link></li>
            <li><Link className="hover:underline" href="/demo#hack">Try to steal her money</Link></li>
            <li><Link className="hover:underline" href="/agent">Register as a POS agent</Link></li>
          </ul>
          <ul className="space-y-2">
            <li className="font-mono text-xs uppercase tracking-[0.14em] opacity-60">Proof</li>
            <li><Link className="hover:underline" href="/proof">Refusals and cash outs</Link></li>
            <li>
              <a className="hover:underline" href={explorerAddress(PROGRAM_ID)} target="_blank" rel="noreferrer">
                Sayso program on Solana devnet
              </a>
            </li>
            <li><a className="hover:underline" href={GITHUB_URL} target="_blank" rel="noreferrer">Source on GitHub</a></li>
          </ul>
        </div>
        <div className="mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-on-indigo/15 pt-6 text-sm opacity-70">
          <span>Built for Dev3pack 2026, the Solana university hackathon.</span>
          <span className="mono-num break-all text-xs">{PROGRAM_ID}</span>
        </div>
      </div>
    </footer>
  );
}
