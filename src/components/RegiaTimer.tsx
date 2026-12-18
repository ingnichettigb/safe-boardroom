import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNow } from "@/hooks/use-now";
import { formatClock, timerRemainingMs, type Session } from "@/lib/safeboard";
import { Button } from "@/components/ui/button";

const PRESETS = [2, 3, 5];

export function RegiaTimer({ session, onChange }: { session: Session; onChange: () => void }) {
  const running = !!session.timer_ends_at;
  const now = useNow(running);
  const remaining = timerRemainingMs(session, now);
  const set = async (patch: Partial<Pick<Session, "timer_ends_at" | "timer_remaining_ms" | "timer_duration_ms">>) => {
    await supabase.from("sessions").update(patch).eq("id", session.id);
    onChange();
  };
  const preset = (m: number) => set({ timer_ends_at: null, timer_remaining_ms: m * 60_000, timer_duration_ms: m * 60_000 });
  const start = () => remaining && remaining > 0 && set({ timer_ends_at: new Date(Date.now() + remaining).toISOString(), timer_remaining_ms: null });
  const pause = () => set({ timer_ends_at: null, timer_remaining_ms: remaining ?? 0 });
  const reset = () => set({ timer_ends_at: null, timer_remaining_ms: null, timer_duration_ms: null });
  const done = remaining === 0;
  return (
    <div className="flex items-center gap-1.5 rounded-xl border bg-card px-2 py-1.5">
      <Timer className="h-4 w-4 text-muted-foreground" />
      <span className={`min-w-14 text-center font-display text-lg font-bold tabular-nums ${done ? "text-destructive" : running ? "text-primary" : ""}`}>
        {remaining == null ? "--:--" : formatClock(remaining)}
      </span>
      {PRESETS.map((m) => (
        <Button key={m} size="sm" variant="secondary" className="h-7 px-2" onClick={() => preset(m)}>{m}′</Button>
      ))}
      {running ? (
        <Button size="sm" className="h-7 px-2" onClick={pause} aria-label="Pausa"><Pause className="h-4 w-4" /></Button>
      ) : (
        <Button size="sm" className="h-7 px-2" onClick={start} disabled={!remaining} aria-label="Avvia"><Play className="h-4 w-4" /></Button>
      )}
      <Button size="sm" variant="ghost" className="h-7 px-2" onClick={reset} aria-label="Reset"><RotateCcw className="h-4 w-4" /></Button>
    </div>
  );
}
