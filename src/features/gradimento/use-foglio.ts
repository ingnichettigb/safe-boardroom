/* ==========================================================================
 * Titolo:         use-foglio.ts
 * Revisione:      01
 * Data revisione: 23/12/2026 21:36
 * Percorso:       src/features/gradimento/use-foglio.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Domande del gradimento valide per la seduta.
 * Modifiche:      Prima emissione.
 * ========================================================================== */
import { useQuery } from "@tanstack/react-query";
import { dbAccesso } from "@/features/test/identita/db";
import { DI_SERIE, type Foglio } from "./domande";

/** undefined finché non si sa; senza versione pubblicata valgono le domande di serie. */
export function useFoglio(sessionId: string | undefined, aperto?: boolean): Foglio | undefined {
  return useQuery({
    queryKey: ["gradimento-foglio", sessionId, aperto],
    enabled: !!sessionId,
    queryFn: async () => {
      const { data, error } = await dbAccesso().rpc("satisfaction_paper", { _session_id: sessionId! });
      // PGRST202 = script SQL non ancora eseguito
      if (error && error.code !== "PGRST202") throw error;
      return (data as Foglio | null) ?? DI_SERIE;
    },
  }).data;
}
