export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-baseline gap-1 font-display tracking-tight ${className}`}>
      <span>sayso</span>
      <span aria-hidden className="relative -top-[0.08em] inline-flex items-end gap-[2px]">
        <i className="block h-[0.3em] w-[0.1em] rounded-full bg-palm" />
        <i className="block h-[0.5em] w-[0.1em] rounded-full bg-palm" />
        <i className="block h-[0.22em] w-[0.1em] rounded-full bg-palm" />
      </span>
    </span>
  );
}
