import { cn } from "@/lib/utils";

/** `bare` returns only the badge, for layouts that place it themselves (carousel cards). */
export function PostNumber({ number, large = false, bare = false, className }: { number: number; large?: boolean; bare?: boolean; className?: string }) {
  const badge = (
    <span aria-label={`Contributo numero ${number}`} className={cn("inline-flex rounded-lg border border-current/20 bg-current/5 px-3 py-1 font-display font-bold tabular-nums", large ? "text-4xl" : "text-xl", className)}>
      #{number}
    </span>
  );
  return bare ? badge : <div className="mt-auto flex justify-end pt-4">{badge}</div>;
}
