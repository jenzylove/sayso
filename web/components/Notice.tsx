import type { ApiError } from "@/lib/api-client";

export function ErrorLine({ error, what }: { error: ApiError; what?: string }) {
  return (
    <p role="alert" className="border-l-4 border-palm py-1 pl-3 text-[0.98rem] text-ink">
      {what ? <strong className="font-semibold">{what}. </strong> : null}
      {error.message}
      {error.code && error.code !== "not_live" && error.code !== "network" ? (
        <span className="ml-1 break-all font-mono text-xs text-ink-soft">({error.code})</span>
      ) : null}
    </p>
  );
}

export function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="border-l-4 border-rule-strong py-1 pl-3 text-ink-soft">{children}</p>;
}

export function ExplorerLink({ href, children = "See it on Solana" }: { href?: string; children?: React.ReactNode }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-semibold text-indigo underline decoration-2 underline-offset-4 hover:text-palm"
    >
      {children}
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </a>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-end gap-[3px] ${className}`} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <i key={i} className="bar block h-4 w-[3px] rounded-full bg-current" style={{ animationDelay: `${i * 0.12}s` }} />
      ))}
    </span>
  );
}
