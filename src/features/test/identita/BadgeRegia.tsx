/** Avviso sul pulsante Test della Regia. */
import { useDaControllare } from "./db";

export function BadgeRegia({ sessionId }: { sessionId: string }) {
  const n = useDaControllare(sessionId).data?.length ?? 0;
  return n ? (
    <span className="ml-2 rounded-full bg-destructive px-2 text-xs font-bold text-destructive-foreground" title="Dati da controllare">
      {n}
    </span>
  ) : null;
}
