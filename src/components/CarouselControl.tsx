import { Pause, RefreshCw } from "lucide-react";
import { CAROUSEL_SECONDS, type CarouselSeconds } from "@/lib/safeboard";

/** Three-way switch for the LIM carousel: a step every 15 s, every 20 s, or blocked. */
export function CarouselControl({ seconds, onChange, compact = false }: { seconds: number | null; onChange: (seconds: CarouselSeconds | null) => void; compact?: boolean }) {
  const item = (pressed: boolean) =>
    `inline-flex items-center gap-1.5 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${compact ? "px-2.5 py-1 text-sm" : "px-3 py-1.5 text-sm"} ${pressed ? "bg-primary text-primary-foreground" : "bg-card text-card-foreground hover:bg-secondary"}`;
  return (
    <div role="group" aria-label="Carosello sulla LIM" className="inline-flex shrink-0 divide-x overflow-hidden rounded-lg border">
      {CAROUSEL_SECONDS.map((value) => (
        <button key={value} type="button" aria-pressed={seconds === value} className={item(seconds === value)} onClick={() => onChange(value)}>
          <RefreshCw className="h-3.5 w-3.5" /> Carosello {value}
        </button>
      ))}
      <button type="button" aria-pressed={!seconds} className={item(!seconds)} onClick={() => onChange(null)}>
        <Pause className="h-3.5 w-3.5" /> Blocca carosello
      </button>
    </div>
  );
}
