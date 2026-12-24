/* ==========================================================================
 * Titolo:         azioni.ts
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/stato/azioni.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { segnaAssente } from "@/features/partecipanti/dati/db";
import { cleanStudentName, isPresente, NAME_MAX, trainerAddErrorMessage, type Occupant, type StatoPresenza } from "../aula";
import type { Previsto } from "../predisposizione/calcolo";

/** Cambia lo stato di chi è già su un banco: la riga resta, così restano nota e collegamento col telefono. */
export async function impostaStato(persone: Occupant[], state: StatoPresenza) {
  const ids = persone.filter((p) => (p.state ?? "presente") !== state).map((p) => p.id);
  if (!ids.length) return;
  const valori = state === "presente" ? { state, created_at: new Date().toISOString() } : { state };
  const { error } = await supabase.from("attendance_seats").update(valori).in("id", ids);
  if (error) toast.error("Stato non salvato: controlla di aver eseguito presenze_stato.sql.");
}

/** Iscritto non ancora arrivato segnato presente dalla regia. */
export async function presenteDaPrevisto(sessionId: string, banco: string, persona: Previsto) {
  const { error } = await supabase.rpc("trainer_add_attendance_seat", {
    _session_id: sessionId, _seat_id: banco,
    _student_name: cleanStudentName(`${persona.last_name} ${persona.first_name}`).slice(0, NAME_MAX),
    _student_class: persona.class_name.trim().toUpperCase().slice(0, 20),
  });
  if (error) toast.error(trainerAddErrorMessage(error.message));
  else if (persona.absent) await segnaAssente(sessionId, persona.fiscal_code, false);
}

/** I tre pulsanti: tutti presenti, tutti assenti, tutti in attesa. */
export async function impostaTutti(
  sessionId: string, state: StatoPresenza, persone: Occupant[],
  previsti: ReadonlyMap<string, Previsto>, senzaBanco: readonly Previsto[],
) {
  try {
    await impostaStato(persone, state);
    if (state === "presente") {
      for (const [banco, p] of previsti) await presenteDaPrevisto(sessionId, banco, p);
      const restano = senzaBanco.length;
      if (restano) toast.warning(`${restano} iscritti senza banco: non segnati presenti.`);
    } else {
      const assente = state === "assente";
      for (const p of [...previsti.values(), ...senzaBanco])
        if (!!p.absent !== assente) await segnaAssente(sessionId, p.fiscal_code, assente);
    }
  } catch {
    toast.error("Operazione non completata: riprova.");
  }
}

/** Iscritti e aggiunti presenti, per i filtri di registro ed esportazione. */
export const soloPresenti = <T extends { state?: string }>(righe: T[]) => righe.filter(isPresente);
