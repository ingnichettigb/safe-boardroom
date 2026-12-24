/* ==========================================================================
 * Titolo:         collegamenti.ts
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/identita/collegamenti.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nuovo: collegamento tra banco e codice fiscale.
 * ========================================================================== */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export function useCollegamenti(sessioni: readonly string[]) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["presenze-collegamenti", ...sessioni],
    enabled: sessioni.length > 0,
    refetchInterval: 5000,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from("presence_links").select("seat_row_id, fiscal_code").in("session_id", [...sessioni]);
      if (error) throw error;
      return data;
    },
  });
  const mappa = new Map((q.data ?? []).map((l) => [l.seat_row_id, l.fiscal_code]));
  const collega = async (seatRowId: string, sessionId: string, cf: string) => {
    const { error } = await supabase.from("presence_links").upsert({ seat_row_id: seatRowId, session_id: sessionId, fiscal_code: cf }, { onConflict: "seat_row_id" });
    if (error) toast.error("Scelta non salvata: la persona è già collegata a un altro banco, oppure manca identita_correzioni.sql.");
    await qc.invalidateQueries({ queryKey: ["presenze-collegamenti"] });
  };
  return { mappa, collega, errore: q.isError };
}
