/* ==========================================================================
 * Titolo:         use-test.ts
 * Revisione:      02
 * Data revisione: 28/12/2026
 * Percorso:       src/features/test/use-test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Tutti i banchi (ogni stato) per l’elenco del test.
 *                 Precedente: Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
import { useQuery } from "@tanstack/react-query";
import { useNow } from "@/hooks/use-now";
import { db, type Impostazioni, type Scheda, type StatoTest } from "./db";

/** Stato letto dal server, con lo scarto tra orologio del server e del dispositivo. */
export function useStato(sessionId: string | undefined, token: string | undefined) {
  return useQuery({
    queryKey: ["test-stato", sessionId, token],
    enabled: !!sessionId && !!token,
    refetchInterval: 3000,
    queryFn: async () => {
      const { data, error } = await db()
        .rpc("test_status", { _session_id: sessionId!, _participant_token: token! })
        .overrideTypes<StatoTest[], { merge: false }>();
      if (error) throw error;
      const r = data[0];
      return r ? { ...r, scarto: Date.parse(r.server_now) - Date.now() } : null;
    },
  });
}

/** Millisecondi che restano, o null se il timer non è attivo. */
export function useRestante(fine: string | null | undefined, scarto = 0): number | null {
  const now = useNow(!!fine);
  return fine ? Math.max(0, Date.parse(fine) - now - scarto) : null;
}

/** Solo formatore. */
export function useTest(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["test", sessionId],
    enabled: !!sessionId,
    refetchInterval: 3000,
    queryFn: async () => {
      const [t, r, p] = await Promise.all([
        db()
          .from("course_tests")
          .select("*")
          .eq("session_id", sessionId!)
          .maybeSingle()
          .overrideTypes<Impostazioni, { merge: false }>(),
        db()
          .from("course_test_responses")
          .select("*")
          .eq("session_id", sessionId!)
          .order("student_name")
          .overrideTypes<Scheda[], { merge: false }>(),
        db()
          .from("attendance_seats")
          .select("id, seat_id, participant_token, student_name, student_class, state")
          .eq("session_id", sessionId!),
      ]);
      const error = t.error ?? r.error ?? p.error;
      if (error) throw error;
      return {
        test: t.data,
        schede: r.data ?? [],
        posti: p.data ?? [],
        presenti: (p.data ?? []).filter((x) => (x.state ?? "presente") === "presente"),
      };
    },
  });
}
