/**
 * File:        registro.ts
 * Percorso:    src/features/registro/registro.ts
 * Ultima mod.: 23/12/2026
 * Scopo:       Funzioni pure del modulo Registro (ordinamento alfabetico, data sessione, stili di stampa).
 */
import type { Occupant } from "@/features/presenze/aula";

/** Ordina gli studenti alfabeticamente per cognome e nome (la tabella del registro). */
export function sortOccupantsByName(occupants: readonly Occupant[]): Occupant[] {
  return [...occupants].sort((a, b) =>
    a.student_name.trim().localeCompare(b.student_name.trim(), "it", { sensitivity: "base" }),
  );
}

/** Codice del registro: codice sessione e codice corso separati da "#" (es. XCPQ68#25-014). */
export function codiceRegistro(codiceSessione: string, codiceCorso: string): string {
  const corso = codiceCorso.trim();
  // Codice progressivo (es. 26_FSLP08_S2): è già univoco, si stampa da solo.
  if (/^(\d{2}_)?[A-Z0-9]+_S\d+$/.test(corso)) return corso;
  return `${codiceSessione.trim()}#${corso}`;
}

/** Data della sessione in formato GG/MM/AAAA. */
export function sessionDateLabel(dateString: string): string {
  const d = new Date(dateString);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Pagina di stampa orizzontale: inserita solo mentre il Registro è aperto, così non tocca le altre stampe. */
export const REGISTRO_PRINT_CSS = "@media print { @page { size: landscape; margin: 8mm; } }";

/** Registro dei corsi: pagine A4 verticali singole senza margini, una pagina per foglio (la mappa aula può occuparne più di una). */
export const REGISTRO_PRINT_A4_CSS =
  "@media print { @page { size: A4 portrait; margin: 0; } .registro-wrap { zoom: 1 !important; box-shadow: none !important; } .registro-pagina { break-after: page; } }";

/**
 * Numero progressivo in basso a destra; la copertina si conta ma non lo mostra.
 * Il numero sta in un margine di 9 mm: le pagine si riducono del 3% per lasciargli posto.
 * Il browser lo stampa solo con "Margini: Predefiniti".
 */
export const NUMERI_PAGINA_CSS =
  '@media print { html, body, main { background: #fff !important; } @page { size: A4 portrait; margin: 0 0 9mm 0; @bottom-right { content: counter(page); font: 10px sans-serif; color: #000; padding-right: 10mm; } } @page :first { @bottom-right { content: ""; } } .registro-wrap { margin: 0 auto; } .registro-pagina, .pagina-libera { zoom: 0.97; } }';
