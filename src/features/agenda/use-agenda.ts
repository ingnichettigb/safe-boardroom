/* ==========================================================================
 * Titolo:         use-agenda.ts
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/agenda/use-agenda.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Agenda (fase 2): lettura a blocchi di sessioni e presenze.
 * ========================================================================== */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Presenza, SessioneAgenda } from "./agenda";

/** Legge finché arriva un blocco vuoto: il database può dare meno righe di quelle chieste. */
export async function leggiABlocchi<T>(
  blocco: (da: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const tutti: T[] = [];
  for (;;) {
    const { data, error } = await blocco(tutti.length);
    if (error) throw error;
    if (!data?.length) return tutti;
    tutti.push(...data);
  }
}

const GRUPPO_ID = 100;

/**
 * I dati in cache sono un elenco di sessioni sotto "my-sessions": così «Date» (DatePreviste)
 * aggiorna anche l'Agenda e propone le aule già usate.
 */
export function useAgenda(userId: string) {
  return useQuery({
    queryKey: ["my-sessions", userId, "agenda"],
    queryFn: async () => {
      const sessioni = await leggiABlocchi<SessioneAgenda>((da) =>
        supabase
          .from("sessions")
          .select("*")
          .eq("owner_id", userId)
          .order("created_at")
          .order("id")
          .range(da, da + 999)
          .overrideTypes<SessioneAgenda[], { merge: false }>(),
      );
      const ids = sessioni.filter((s) => !s.deleted_at).map((s) => s.id);
      const presenze: Presenza[] = [];
      for (let i = 0; i < ids.length; i += GRUPPO_ID) {
        const gruppo = ids.slice(i, i + GRUPPO_ID);
        presenze.push(
          ...(await leggiABlocchi<Presenza>((da) =>
            supabase
              .from("attendance_seats")
              .select("session_id, created_at")
              .in("session_id", gruppo)
              .eq("state", "presente")
              .order("id")
              .range(da, da + 999),
          )),
        );
      }
      return sessioni.map((s) => ({ ...s, arrivi: presenze.filter((p) => p.session_id === s.id) }));
    },
  });
}
