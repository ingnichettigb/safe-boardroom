/* ==========================================================================
 * Titolo:         use-attestati.ts
 * Revisione:      01
 * Data revisione: 26/12/2026
 * Percorso:       src/features/attestati/use-attestati.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Sola lettura delle consegne del test di tutte le sedute, collegate per codice fiscale.
 * ========================================================================== */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Consegna } from "./dati";

export type Consegne = { consegne: Consegna[]; nonCollegate: string[] };
type Scheda = {
  session_id: string;
  participant_token: string;
  student_name: string;
  submitted_at: string;
  score: number;
  correct: boolean[];
};
type Identita = { session_id: string; participant_token: string; fiscal_code: string };

export function collegaConsegne(
  schede: readonly Scheda[],
  identita: readonly Identita[],
): Consegne {
  const chiave = (x: { session_id: string; participant_token: string }) =>
    `${x.session_id}|${x.participant_token}`;
  const cf = new Map(identita.map((i) => [chiave(i), i.fiscal_code.trim()]));
  const consegne: Consegna[] = [];
  const nonCollegate: string[] = [];
  for (const s of schede) {
    const codice = cf.get(chiave(s));
    if (codice)
      consegne.push({
        cf: codice,
        submitted_at: s.submitted_at,
        score: s.score,
        domande: s.correct.length,
      });
    else nonCollegate.push(s.student_name);
  }
  return { consegne, nonCollegate };
}

/** Solo formatore (le regole del database lo impongono). */
export function useAttestati(sedute: readonly string[], attivo: boolean) {
  return useQuery({
    queryKey: ["attestati-consegne", ...sedute],
    enabled: attivo && sedute.length > 0,
    refetchInterval: 5000,
    queryFn: async (): Promise<Consegne> => {
      const [r, i] = await Promise.all([
        supabase
          .from("course_test_responses")
          .select("session_id, participant_token, student_name, submitted_at, score, correct")
          .in("session_id", [...sedute]),
        supabase
          .from("test_identities")
          .select("session_id, participant_token, fiscal_code")
          .in("session_id", [...sedute]),
      ]);
      const error = r.error ?? i.error;
      if (error) throw error;
      return collegaConsegne(r.data ?? [], i.data ?? []);
    },
  });
}
