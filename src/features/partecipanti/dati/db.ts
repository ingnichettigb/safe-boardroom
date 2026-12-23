/** Partecipanti previsti di una sessione (tabella di docs/sql/partecipanti.sql). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Partecipante = { session_id: string; student_id: string | null; last_name: string; first_name: string; class_name: string; fiscal_code: string; absent?: boolean };
type Db = { public: { Tables: { session_participants: { Row: Partecipante; Insert: Partecipante; Update: Partial<Partecipante>; Relationships: [] } }; Views: Record<never, never>; Functions: Record<never, never> } };
const tabella = () => (supabase as unknown as SupabaseClient<Db>).from("session_participants");

export async function leggiPartecipanti(sessionId: string): Promise<Partecipante[]> {
  const tutti: Partecipante[] = [];
  for (;;) {
    const { data, error } = await tabella().select("*").eq("session_id", sessionId).order("fiscal_code").range(tutti.length, tutti.length + 999);
    if (error) throw error;
    if (!data.length) return tutti.sort((a, b) => `${a.last_name} ${a.first_name}`.localeCompare(`${b.last_name} ${b.first_name}`, "it"));
    tutti.push(...data);
  }
}
export async function aggiungiPartecipanti(righe: Partecipante[]) {
  for (let i = 0; i < righe.length; i += 500) {
    const { error } = await tabella().upsert(righe.slice(i, i + 500), { onConflict: "session_id,fiscal_code", ignoreDuplicates: true });
    if (error) throw error;
  }
}
export async function togliPartecipante(sessionId: string, cf: string) {
  const { error } = await tabella().delete().eq("session_id", sessionId).eq("fiscal_code", cf);
  if (error) throw error;
}
/** Assenza segnata a mano (colonna di docs/sql/partecipanti_assente.sql). */
export async function segnaAssente(sessionId: string, cf: string, absent: boolean) {
  const { error } = await tabella().update({ absent }).eq("session_id", sessionId).eq("fiscal_code", cf);
  if (error) throw error;
}
/** La seduta successiva parte con gli stessi partecipanti della prima. */
export async function copiaPartecipanti(daSessione: string, aCodice: string) {
  const { data, error } = await supabase.from("sessions").select("id").eq("code", aCodice).single();
  if (error) throw error;
  await aggiungiPartecipanti((await leggiPartecipanti(daSessione)).map(({ absent: _soloDiQuestaSeduta, ...p }) => ({ ...p, session_id: data.id })));
}
