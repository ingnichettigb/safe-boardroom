/**
 * File:        rischio.ts
 * Percorso:    src/features/specifico_4h/rischio.ts
 * Revisione:   01
 * Ultima mod.: 30/12/2026
 * Progetto:    SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:       Rischio del corso specifico ricavato dalla sigla del codice progressivo (funzioni pure).
 * Modifica:    Prima emissione.
 */
const LIVELLI = { FSLP04: 0, FSLPI04: 1, FSLP08: 1, FSLP12: 2 } as const;
const NOMI = ["Rischio basso", "Rischio medio", "Rischio alto"] as const;

/** Posizione nelle righe di durata (0 basso, 1 medio, 2 alto); null se la sigla non è riconosciuta. */
export function livelloDaSigla(codice: string): number | null {
  const sigla = /^(?:\d{2}_)?([A-Z0-9]+)_S\d+$/.exec(codice.trim())?.[1];
  return sigla && sigla in LIVELLI ? LIVELLI[sigla as keyof typeof LIVELLI] : null;
}

/** Preselezione della durata nel Registro: solo per il corso da 4 ore. */
export const durataDaSigla = (kind: string, codice: string, riserva: number) =>
  kind === "specifico_4h" ? (livelloDaSigla(codice) ?? riserva) : riserva;

/** Dicitura sull'attestato: solo per i corsi specifici; vuota se la sigla non è riconosciuta. */
export function rischioAttestato(kind: string, codice: string): string {
  if (kind !== "specifico" && kind !== "specifico_4h") return "";
  const n = livelloDaSigla(codice);
  return n === null ? "" : NOMI[n]!;
}
