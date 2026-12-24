/* ==========================================================================
 * Titolo:         use-gradimento.ts
 * Revisione:      02
 * Data revisione: 24/12/2026
 * Percorso:       src/features/gradimento/use-gradimento.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
import { useQuery } from "@tanstack/react-query";
import { db, type Motivi } from "./db";

export function useStato(sessionId: string | undefined, token: string | undefined) {
  return useQuery({
    queryKey: ["gradimento-stato", sessionId, token],
    enabled: !!sessionId && !!token,
    refetchInterval: 3000,
    queryFn: async () => {
      const { data, error } = await db().rpc("satisfaction_status", {
        _session_id: sessionId!,
        _participant_token: token!,
      });
      if (error) throw error;
      return data[0] ?? null;
    },
  });
}

/** Solo formatore: apertura, schede (senza nomi) e presenti con il codice del telefono. */
export function useGradimento(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["gradimento", sessionId],
    enabled: !!sessionId,
    refetchInterval: 4000,
    queryFn: async () => {
      const [survey, responses, seats] = await Promise.all([
        db()
          .from("satisfaction_surveys")
          .select("is_open")
          .eq("session_id", sessionId!)
          .maybeSingle(),
        db()
          .from("satisfaction_responses")
          .select("id, participant_token, answers, reasons, questions_answer")
          .eq("session_id", sessionId!)
          .overrideTypes<Motivi[]>(),
        db()
          .from("attendance_seats")
          .select("seat_id, participant_token, student_name")
          .eq("session_id", sessionId!)
          .eq("state", "presente"),
      ]);
      const error = survey.error ?? responses.error ?? seats.error;
      if (error) throw error;
      return {
        aperto: survey.data?.is_open ?? false,
        schede: responses.data ?? [],
        presenti: seats.data ?? [],
      };
    },
  });
}

/** I nomi si leggono solo quando il formatore accende "Mostra autore". */
export function useAutori(sessionId: string | undefined, attivo: boolean) {
  return useQuery({
    queryKey: ["gradimento-autori", sessionId],
    enabled: !!sessionId && attivo,
    refetchInterval: 4000,
    queryFn: async () => {
      const { data, error } = await db()
        .from("satisfaction_authors")
        .select("response_id, real_author_name, seat_id")
        .eq("session_id", sessionId!);
      if (error) throw error;
      return new Map(data.map((a) => [a.response_id, a]));
    },
  });
}
