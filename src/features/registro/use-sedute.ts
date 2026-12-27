/**
 * File:        use-sedute.ts
 * Percorso:    src/features/registro/use-sedute.ts
 * Ultima mod.: 24/12/2026
 * Scopo:       Corsi a più sedute: trova le sedute collegate e crea la successiva (nuova sessione con propria mappa aula e presenze).
 */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CORSI, type CorsoKind } from "./corsi";
import { prefissoAnno } from "@/features/alunni/anagrafica";
import { generateSessionCode, TITLE_MAX, type Session } from "@/lib/safeboard";

export const ORDINALI = ["prima", "seconda", "terza"] as const;
export const seduteDelCorso = (kind: string | null | undefined): number => CORSI[kind as CorsoKind]?.sedute ?? 1;

/** Tutte le sedute del corso in ordine, partendo da una qualunque. Solo per i corsi a più sedute. */
export function useSeduteCollegate(s: Session | null | undefined) {
  const multi = seduteDelCorso(s?.course_kind) > 1;
  const primaId = !s ? null : (s.sitting ?? 1) > 1 ? (s.first_session_id ?? null) : s.id;
  return useQuery({
    queryKey: ["sedute-collegate", primaId],
    enabled: multi && !!primaId,
    queryFn: async () => {
      const { data, error } = await supabase.from("sessions").select("*").or(`id.eq.${primaId},first_session_id.eq.${primaId}`);
      if (error) throw error;
      return (data as Session[]).sort((a, b) => (a.sitting ?? 1) - (b.sitting ?? 1));
    },
  });
}

/** Crea la seduta n: stessa classe, codice corso, anno e tipo, nuovo codice. Restituisce il codice della nuova sessione. */
export async function creaSeduta(prima: Session, ownerId: string, n: number): Promise<string> {
  const titolo = (prima.title ? `${prima.title} · seduta ${n}` : `Seduta ${n}`).slice(0, TITLE_MAX);
  for (let i = 0; i < 5; i++) {
    const code = `${prefissoAnno(prima.school_year, prima.created_at)}${generateSessionCode()}`;
    const { error } = await supabase.from("sessions").insert({
      code,
      owner_id: ownerId,
      title: titolo,
      class_name: prima.class_name,
      course_code: prima.course_code,
      school_year: prima.school_year ?? null,
      course_kind: prima.course_kind ?? null,
      sitting: n,
      ...(prima.planned_dates ? { planned_dates: prima.planned_dates } : {}),
      ...(prima.planned_times ? { planned_times: prima.planned_times } : {}),
      ...(prima.planned_rooms ? { planned_rooms: prima.planned_rooms } : {}),
      first_session_id: prima.id,
    });
    if (!error) return code;
    if (error.code !== "23505") throw error;
  }
  throw new Error("Impossibile generare un codice");
}
