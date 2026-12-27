/* ==========================================================================
 * Titolo:         db.ts
 * Revisione:      01
 * Data revisione: 27/12/2026
 * Percorso:       src/features/note/db.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Lettura e scrittura delle note al banco e alla persona.
 * ========================================================================== */
import type { SupabaseClient } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { chiaveNome } from "@/features/alunni/anagrafica";

export type Nota = {
  id: string;
  seat_id: string;
  person_name: string | null;
  body: string;
  created_at: string;
};
const tabella = () => (supabase as unknown as SupabaseClient).from("trainer_notes");

export const stessaPersona = (nota: Nota, nome: string) =>
  !!nota.person_name && chiaveNome(nota.person_name) === chiaveNome(nome);
export const oraNota = (n: Nota) =>
  new Date(n.created_at).toLocaleString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

export function useNote(sessionId: string | undefined) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["note", sessionId],
    enabled: !!sessionId,
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await tabella()
        .select("id, seat_id, person_name, body, created_at")
        .eq("session_id", sessionId!)
        .order("created_at");
      if (error) throw error;
      return data as Nota[];
    },
  });
  const fatto = async (op: PromiseLike<{ error: unknown }>, errore: string) => {
    const { error } = await op;
    if (error) toast.error(errore);
    await qc.invalidateQueries({ queryKey: ["note", sessionId] });
    return !error;
  };
  return {
    note: q.data ?? [],
    errore: q.isError,
    aggiungi: (seat_id: string, body: string, person_name: string | null) =>
      fatto(
        tabella().insert({ session_id: sessionId, seat_id, body, person_name }),
        "Nota non salvata",
      ),
    assegna: (id: string, person_name: string | null) =>
      fatto(tabella().update({ person_name }).eq("id", id), "Operazione non riuscita"),
    elimina: (id: string) => fatto(tabella().delete().eq("id", id), "Nota non eliminata"),
  };
}
