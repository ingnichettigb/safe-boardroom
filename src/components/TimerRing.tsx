import { useNow } from "@/hooks/use-now";
import { formatClock, timerRemainingMs, timerRing, type Session } from "@/lib/safeboard";

const R = 52;
const C = 2 * Math.PI * R;

/** Classroom countdown for students: a ring that empties clockwise around mm:ss. */
export function TimerRing({ session }: { session: Session }) {
  const running = !!session.timer_ends_at;
  const now = useNow(running);
  const ms = timerRemainingMs(session, now);
  if (ms == null) return null;
  const { fraction, urgent } = timerRing(ms, session.timer_duration_ms);
  const done = ms === 0;
  const tone = urgent ? "text-timer-urgent" : "text-timer-ok";
  return (
    <div className="mb-6 flex flex-col items-center" role="timer" aria-label="Tempo rimasto" data-urgent={urgent}>
      <div className="relative h-28 w-28">
        <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true">
          <circle cx="60" cy="60" r={R} fill="none" strokeWidth="9" className="stroke-muted" />
          <g transform="translate(60 60) rotate(-90) scale(1 -1)">
            <circle r={R} fill="none" strokeWidth="9" strokeLinecap="round" stroke="currentColor" className={`${tone} transition-[stroke-dashoffset] duration-300 ease-linear`} strokeDasharray={C} strokeDashoffset={C * (1 - fraction)} />
          </g>
        </svg>
        <span className={`absolute inset-0 grid place-items-center font-display text-2xl font-bold tabular-nums ${urgent ? "text-timer-urgent" : ""}`}>{formatClock(ms).padStart(5, "0")}</span>
      </div>
      {done ? <p className="mt-2 text-sm font-bold text-timer-urgent">Tempo scaduto!</p> : !running && <p className="mt-2 text-sm text-muted-foreground">Timer in pausa</p>}
    </div>
  );
}
