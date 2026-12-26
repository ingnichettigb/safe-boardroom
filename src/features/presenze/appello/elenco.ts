/* ==========================================================================
 * Titolo:         elenco.ts
 * Revisione:      01
 * Data revisione: 26/12/2026
 * Percorso:       src/features/presenze/appello/elenco.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Chiamata classica: logica pura dell'elenco (nessun database).
 * ========================================================================== */
import { chiaveNome, chiaveTesto } from "@/features/alunni/anagrafica";
import { NOTE_MAX, type Occupant } from "../aula";
import type { Previsto } from "../predisposizione/calcolo";

export type StatoVoce = "da-chiamare" | "presente" | "assente";
export type Voce = { persona: Previsto; posto: Occupant | null; stato: StatoVoce };

/** Iscritti in ordine alfabetico, ciascuno con il suo banco (se ce l'ha). */
export function vociAppello(iscritti: readonly Previsto[], occupanti: readonly Occupant[]) {
  const it = new Intl.Collator("it", { sensitivity: "base" });
  const liberi = [...occupanti].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const voci: Voce[] = [...iscritti]
    .sort((a, b) => it.compare(a.last_name, b.last_name) || it.compare(a.first_name, b.first_name))
    .map((persona) => {
      const chiave = chiaveNome(`${persona.last_name} ${persona.first_name}`);
      const stessoNome = liberi.filter((o) => chiaveNome(o.student_name) === chiave);
      const posto =
        stessoNome.find(
          (o) => chiaveTesto(o.student_class ?? "") === chiaveTesto(persona.class_name),
        ) ??
        stessoNome[0] ??
        null;
      if (posto) liberi.splice(liberi.indexOf(posto), 1);
      const s = posto ? (posto.state ?? "presente") : persona.absent ? "assente" : "attesa";
      return { persona, posto, stato: s === "attesa" ? "da-chiamare" : (s as StatoVoce) };
    });
  return { voci, aggiunti: liberi };
}

/** «Entrato alle 09:30» in coda alla nota, con l'ora locale. */
export function notaConOra(nota: string, verbo: "Entrato" | "Uscito", ora: Date) {
  const hhmm = `${String(ora.getHours()).padStart(2, "0")}:${String(ora.getMinutes()).padStart(2, "0")}`;
  const testo = `${verbo} alle ${hhmm}`;
  return (nota.trim() ? `${nota.trim()}, ${testo}` : testo).slice(0, NOTE_MAX);
}
