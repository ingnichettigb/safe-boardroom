/**
 * File:        tipi.ts
 * Percorso:    src/features/test/tipi.ts
 * Ultima mod.: 30/12/2026
 * Scopo:       Tipi e regole pure del test (nessuna dipendenza dal gradimento).
 * Modifica:    30/12/2026 - Corso specifico 4 ore (specifico_4h).
 *                 28/12/2026 - Corso Integrazione per cambio sede o mansione (FAI004).
 */
export type Domanda = { testo: string; opzioni: string[] };
export type Kind = "base" | "specifico" | "specifico_4h" | "evacuazione" | "preposti" | "aggiornamento_specifico" | "aggiornamento_preposti" | "integrazione";
export const NOME_CORSO: Record<Kind, string> = { base: "Corso Base", specifico: "Corso Specifico", specifico_4h: "Corso Specifico 4 ore", evacuazione: "Evacuazione", preposti: "Preposti", aggiornamento_specifico: "Aggiornamento specifico", aggiornamento_preposti: "Aggiornamento preposti", integrazione: "Integrazione sede o mansione" };

/** Ordine mescolato ma stabile: lo stesso telefono rivede sempre la stessa sequenza. */
export function ordine(n: number, seme: string, mescola: boolean): number[] {
  const out = Array.from({ length: n }, (_, i) => i);
  if (!mescola) return out;
  let h = 2166136261;
  for (const c of seme) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  for (let i = n - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + i;
    const j = (h >>> 0) % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
