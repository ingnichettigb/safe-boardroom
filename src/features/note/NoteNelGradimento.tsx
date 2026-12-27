/* ==========================================================================
 * Titolo:         NoteNelGradimento.tsx
 * Revisione:      01
 * Data revisione: 27/12/2026
 * Percorso:       src/features/note/NoteNelGradimento.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Note di un alunno (tutte le sedute del corso) accanto alla sua scheda di gradimento.
 * ========================================================================== */
import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { oraNota, stessaPersona, type Nota } from "./db";

export function useNoteCorso(
  sessionId: string,
  firstId: string | null | undefined,
  attivo: boolean,
) {
  const primo = firstId ?? sessionId;
  return useQuery({
    queryKey: ["note-corso", primo],
    enabled: attivo,
    queryFn: async () => {
      const db = supabase as unknown as SupabaseClient;
      const sedute = await db
        .from("sessions")
        .select("id")
        .or(`id.eq.${primo},first_session_id.eq.${primo}`);
      if (sedute.error) throw sedute.error;
      const { data, error } = await db
        .from("trainer_notes")
        .select("id, seat_id, person_name, body, created_at")
        .in(
          "session_id",
          sedute.data.map((s) => s.id),
        )
        .not("person_name", "is", null)
        .order("created_at");
      if (error) throw error;
      return data as Nota[];
    },
  });
}

export function NoteAlunno({ note, nome }: { note: Nota[] | undefined; nome: string | undefined }) {
  const sue = nome ? (note ?? []).filter((n) => stessaPersona(n, nome)) : [];
  if (!sue.length) return null;
  return (
    <ul className="my-1 space-y-0.5 text-xs text-warning">
      {sue.map((n) => (
        <li key={n.id}>
          {oraNota(n)} · {n.body}
        </li>
      ))}
    </ul>
  );
}
