/**
 * File:        use-sedute.ts
 * Percorso:    src/features/registro/use-sedute.ts
 * Ultima mod.: 20/12/2026
 * Scopo:       Corso Specifico a due sedute: trova la prima e la seconda seduta collegate e crea la seconda seduta (nuova sessione con propria mappa aula e presenze).
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { generateSessionCode, TITLE_MAX, type Session } from "@/lib/safeboard";

/** Prima seduta e (se esiste) seconda seduta, partendo da una qualunque delle due. Solo per i corsi Specifici. */
export function useSeduteCollegate(s: Session | null | undefined) {
  const specifico = s?.course_kind === "specifico";
  const primaId = !s ? null : s.sitting === 2 ? (s.first_session_id ?? null) : s.id;
  return useQuery({
    queryKey: ["sedute-collegate", primaId],
    enabled: specifico && !!primaId,
    queryFn: async () => {
      const { data, error } = await supabase.from("sessions").select("*").or(`id.eq.${primaId},first_session_id.eq.${primaId}`);
      if (error) throw error;
      const righe = data as Session[];
      return { prima: righe.find((r) => r.id === primaId) ?? null, seconda: righe.find((r) => r.first_session_id === primaId) ?? null };
    },
  });
}

/** Crea la seconda seduta: stessa classe, codice corso, anno e tipo, nuovo codice. Restituisce il codice della nuova sessione. */
export async function creaSecondaSeduta(prima: Session, ownerId: string): Promise<string> {
  const titolo = (prima.title ? `${prima.title} · seduta 2` : "Seconda seduta").slice(0, TITLE_MAX);
  for (let i = 0; i < 5; i++) {
    const code = generateSessionCode();
    const { error } = await supabase.from("sessions").insert({
      code,
      owner_id: ownerId,
      title: titolo,
      class_name: prima.class_name,
      course_code: prima.course_code,
      school_year: prima.school_year ?? null,
      course_kind: "specifico",
      sitting: 2,
      first_session_id: prima.id,
    });
    if (!error) return code;
    if (error.code !== "23505") throw error;
  }
  throw new Error("Impossibile generare un codice");
}
