/* ==========================================================================
 * Titolo:         azioni.ts
 * Revisione:      01
 * Data revisione: 26/12/2026
 * Percorso:       src/features/presenze/appello/azioni.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Chiamata classica: mette un iscritto su un banco, presente o assente.
 * ========================================================================== */
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { segnaAssente } from "@/features/partecipanti/dati/db";
import { cleanStudentName, NAME_MAX, trainerAddErrorMessage } from "../aula";
import type { Previsto } from "../predisposizione/calcolo";

export async function posaSulBanco(
  sessionId: string,
  banco: string,
  persona: Previsto,
  stato: "presente" | "assente",
) {
  const { error } = await supabase.rpc("trainer_add_attendance_seat", {
    _session_id: sessionId,
    _seat_id: banco,
    _student_name: cleanStudentName(`${persona.last_name} ${persona.first_name}`).slice(
      0,
      NAME_MAX,
    ),
    _student_class: persona.class_name.trim().toUpperCase().slice(0, 20),
  });
  if (error) {
    toast.error(trainerAddErrorMessage(error.message));
    return;
  }
  if (stato === "assente") {
    // La funzione crea sempre un «presente»: subito dopo si cambia stato.
    const r = await supabase
      .from("attendance_seats")
      .update({ state: "assente" })
      .eq("session_id", sessionId)
      .eq("seat_id", banco);
    if (r.error)
      toast.error("Alunno messo al banco ma risulta presente: tocca il triangolino rosso.");
  }
  // Con il banco, lo stato è quello del banco: l'assenza «senza banco» non serve più.
  if (persona.absent) {
    try {
      await segnaAssente(sessionId, persona.fiscal_code, false);
    } catch {
      toast.error("Assenza precedente non annullata.");
    }
  }
}
