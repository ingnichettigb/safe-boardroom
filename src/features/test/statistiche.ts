/**
 * File:        statistiche.ts
 * Percorso:    src/features/test/statistiche.ts
 * Progetto:    SafeBoard (ingnichettigb/safe-boardroom)
 * Revisione:   02
 * Ultima mod.: 27/12/2026
 * Scopo:       Calcoli puri del riepilogo domande in Regia (nessun accesso al database).
 */
import { SOGLIA_AVVISO } from "@/features/attestati/dati";
import type { Scheda } from "./db";
import type { Domanda } from "./tipi";

export type Versione = { id: number; questions: Domanda[]; correct: number[] };
export type StatDomanda = {
  chiave: string;
  testo: string;
  ricevuta: number;
  esatte: number;
  errori: number;
  vuote: number;
};

/**
 * Ogni domanda conta solo chi l'ha ricevuta. Se tra due versioni cambiano testo,
 * opzioni o risposta esatta, le righe restano separate.
 * Ritorna null se manca il testo di qualche domanda: meglio nulla che numeri parziali.
 */
export function statisticheDomande(
  schede: Scheda[],
  serie: Domanda[],
  versioni: Versione[],
): StatDomanda[] | null {
  const righe = new Map<string, StatDomanda & { indice: number; versione: number }>();
  for (const s of schede) {
    const v = s.version_id ? versioni.find((x) => x.id === s.version_id) : undefined;
    if (s.version_id && !v) return null;
    for (let i = 0; i < s.correct.length; i++) {
      const indice = v ? s.question_ids?.[i] : i;
      const d = indice === undefined ? undefined : (v?.questions ?? serie)[indice];
      if (indice === undefined || !d) return null;
      const chiave = JSON.stringify([d.testo, d.opzioni, v?.correct[indice] ?? null]);
      const r = righe.get(chiave) ?? {
        chiave,
        testo: d.testo,
        ricevuta: 0,
        esatte: 0,
        errori: 0,
        vuote: 0,
        indice,
        versione: s.version_id ?? 0,
      };
      r.ricevuta++;
      if (s.correct[i]) r.esatte++;
      else r.errori++;
      if (!s.answers[i]) r.vuote++;
      righe.set(chiave, r);
    }
  }
  return [...righe.values()]
    .sort((a, b) => a.indice - b.indice || a.versione - b.versione)
    .map(({ indice: _i, versione: _v, ...r }) => r);
}

/** Percentuale di errori decrescente; a parità resta l'ordine del test. */
export function piuErroriPrima(righe: StatDomanda[]): StatDomanda[] {
  return [...righe].sort((a, b) => b.errori / b.ricevuta - a.errori / a.ricevuta || b.errori - a.errori);
}

/** Media della classe in percentuale, null senza consegne. */
export function mediaPercentuale(schede: Scheda[]): number | null {
  const valide = schede.filter((s) => s.correct.length);
  if (!valide.length) return null;
  return Math.round((valide.reduce((a, s) => a + s.score / s.correct.length, 0) / valide.length) * 100);
}

/** Stessa soglia dell'avviso negli Attestati (70%). */
export const superato = (s: Pick<Scheda, "score" | "correct">) =>
  s.correct.length > 0 && s.score / s.correct.length >= SOGLIA_AVVISO;

/** Chi non ha superato va in cima; dentro i due gruppi resta l'ordine ricevuto. */
export const nonSuperatiPrima = <T extends Pick<Scheda, "score" | "correct">>(schede: readonly T[]) =>
  [...schede].sort((a, b) => Number(superato(a)) - Number(superato(b)));
