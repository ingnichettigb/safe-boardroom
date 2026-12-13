export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-2 font-display font-bold tracking-tight ${className}`}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M4 4h12l4 4v12H4z" /><path d="M8 12h8M8 16h5" /></svg>
      </span>
      <span className="shrink-0">SafeBoard</span>
      <span className="min-w-0 text-xs font-medium leading-snug tracking-normal sm:text-sm">By Ing. Nichetti Gian Battista</span>
    </span>
  );
}
