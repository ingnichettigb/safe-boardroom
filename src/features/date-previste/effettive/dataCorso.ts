/* ==========================================================================
 * Titolo:         dataCorso.ts
 * Revisione:      02
 * Data revisione: 31/12/2026
 * Percorso:       src/features/date-previste/effettive/dataCorso.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Priorità alla data prevista rispetto alle presenze se la
 *                 data effettiva non è ancora stata confermata.
 * ========================================================================== */
/** Data da scrivere nei documenti: quella scelta, poi la prevista, poi quella delle presenze, infine la creazione. */
import { dataSeduta } from "@/features/registro/sedute";
import type { Session } from "@/lib/safeboard";
import { dataIt } from "../testo/testo";

export function dataSedutaDocumento(s: Session, prevista: string | undefined, arrivi: readonly string[]): string {
  return dataIt(s.held_date) || dataIt(prevista) || dataSeduta(arrivi, s.created_at);
}
/** Periodo del corso: una data sola oppure "prima – ultima", comprese le sedute solo previste. */
export function periodoCorso(svolte: readonly string[], previste: readonly string[] | null | undefined): string {
  const tutte = [...svolte, ...(previste ?? []).slice(svolte.length).map(dataIt).filter(Boolean)];
  const chiave = (d: string) => d.split("/").reverse().join("");
  const ordinate = [...new Set(tutte)].sort((a, b) => chiave(a).localeCompare(chiave(b)));
  return ordinate.length > 1 ? `${ordinate[0]} – ${ordinate.at(-1)}` : (ordinate[0] ?? "");
}
