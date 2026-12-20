import { Pause, RefreshCw, Timer } from "lucide-react";
import { CAROUSEL_SECONDS, type CarouselPace } from "@/lib/safeboard";

/** Four-way switch for the LIM carousel: each post-it's own reading time, a step every 10 or 15 s, or blocked. */
export function CarouselControl({ pace, onChange, compact = false }: { pace: CarouselPace | number; onChange: (pace: CarouselPace) => void; compact?: boolean }) {
  const item = (pressed: boolean) =>
    `inline-flex items-center gap-1.5 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${compact ? "px-2.5 py-1 text-sm" : "px-3 py-1.5 text-sm"} ${pressed ? "bg-primary text-primary-foreground" : "bg-card text-card-foreground hover:bg-secondary"}`;
  return (
    <div role="group" aria-label="Carosello sulla LIM" className="inline-flex shrink-0 divide-x overflow-hidden rounded-lg border">
      <button type="button" aria-pressed={pace === "auto"} title="Ogni post-it resta al centro il tempo che serve a leggerlo, più 3 secondi" className={item(pace === "auto")} onClick={() => onChange("auto")}>
        <Timer className="h-3.5 w-3.5" /> Carosello Auto
      </button>
      {CAROUSEL_SECONDS.map((value) => (
        <button key={value} type="button" aria-pressed={pace === value} className={item(pace === value)} onClick={() => onChange(value)}>
          <RefreshCw className="h-3.5 w-3.5" /> Carosello {value}
        </button>
      ))}
      <button type="button" aria-pressed={pace === null} className={item(pace === null)} onClick={() => onChange(null)}>
        <Pause className="h-3.5 w-3.5" /> Blocca carosello
      </button>
    </div>
  );
}

/** Just a number in a circle: how many times every post-it has been through the centre. */
export function CarouselRounds({ rounds, large = false }: { rounds: number; large?: boolean }) {
  return (
    <div role="status" aria-label={`Giri completati: ${rounds}`} title="Giri completati" className={`grid shrink-0 place-items-center rounded-full border-primary bg-card font-display font-bold tabular-nums text-card-foreground ${large ? "h-20 w-20 border-4 text-4xl shadow-2xl" : "h-9 w-9 border-2 text-base"}`}>
      {rounds}
    </div>
  );
}
