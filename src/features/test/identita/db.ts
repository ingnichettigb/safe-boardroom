/* ==========================================================================
 * Titolo:         db.ts
 * Revisione:      02
 * Data revisione: 23/12/2026 (aggiornamento accesso al test)
 * Percorso:       src/features/test/identita/db.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Tipi e accesso ai dati di identità del test.
 * Modifiche:      Nuovi stati, client per test_accesso.sql, avvisi per attesa e da associare.
 * ========================================================================== */
/** Tabella e funzioni di docs/sql/test_identita.sql. */
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Persona = { last_name: string; first_name: string; class_name: string; fiscal_code: string; birth_place: string; birth_date: string };
/** In tabella la data di nascita può mancare. */
export type Identita = Omit<Persona, "birth_date"> & {
  birth_date: string | null;
  session_id: string;
  participant_token: string;
  student_id: string | null;
  status: "ok" | "da_controllare" | "attesa" | "conferma" | "da_associare";
  note: string;
};
export const dbId = () => supabase;
/** Funzioni e colonne di test_accesso.sql, non ancora nei tipi generati. */
export const dbAccesso = () => supabase as unknown as SupabaseClient;

/** Solo formatore: chi aspetta un controllo. */
export function useDaControllare(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["test-identita", sessionId],
    enabled: !!sessionId,
    refetchInterval: 4000,
    queryFn: async () => {
      const { data, error } = await dbId().from("test_identities").select("*").eq("session_id", sessionId!).in("status", ["attesa", "da_controllare", "da_associare"] as never).order("last_name").overrideTypes<Identita[], { merge: false }>();
      if (error) throw error;
      return data;
    },
  });
}
