import Link from "next/link";
import { ThemeToggle } from "./ThemeToggle";
import { Wordmark } from "./Wordmark";

export function SiteHeader() {
  return (
    <header className="relative z-30">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-1 px-4 py-3 sm:px-6">
        <Link href="/" className="text-[1.7rem] leading-none text-ink" aria-label="Sayso home">
          <Wordmark />
        </Link>
        <div className="flex items-center text-[0.95rem] font-semibold sm:gap-1">
          <Link href="/demo" className="rounded-full px-2.5 py-2 hover:bg-paper-2 sm:px-3">Demo</Link>
          <Link href="/proof" className="rounded-full px-2.5 py-2 hover:bg-paper-2 sm:px-3">Proof</Link>
          <Link href="/agent" className="hidden rounded-full px-3 py-2 hover:bg-paper-2 sm:inline-block">For agents</Link>
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
