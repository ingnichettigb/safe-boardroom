/**
 * File:        registro.ts
 * Percorso:    src/features/registro/registro.ts
 * Ultima mod.: 29/12/2026
 * Scopo:       Funzioni pure del modulo Registro (ordinamento alfabetico, data sessione, stili di stampa).
 * Modifica:    29/12/2026: posizione del Registro per i presenti della mappa aula.
 */
import { chiaveClasse, chiaveNome } from "@/features/alunni/anagrafica";
import type { Occupant } from "@/features/presenze/aula";

/** Riga del Registro quanto basta per ritrovare chi siede in aula. */
export type RigaPosizione = { nome: string; alias?: string; classe?: string | null };

/**
 * Mette i presenti di una seduta nell'ordine del Registro: una voce per ogni riga, vuota (`p: null`)
 * per chi è assente. `numeri` dà la posizione di ogni presente; chi non è nel Registro resta in coda senza numero.
 */
export function posizioniRegistro(righe: readonly RigaPosizione[], people: readonly Occupant[]) {
  const liberi = [...people];
  const numeri = new Map<string, number>();
  const tabella: { n: number | null; p: Occupant | null }[] = righe.map((r, i) => {
    const chiavi = [r.nome, ...(r.alias ? [r.alias] : [])].map(chiaveNome);
    const stessi = liberi.filter((o) => chiavi.includes(chiaveNome(o.student_name)));
    // Omonimi: prima chi ha la stessa classe della riga.
    const p = stessi.find((o) => chiaveClasse(o.student_class ?? "") === chiaveClasse(r.classe ?? "")) ?? stessi[0] ?? null;
    if (p) {
      liberi.splice(liberi.indexOf(p), 1);
      numeri.set(p.id, i + 1);
    }
    return { n: i + 1, p };
  });
  return { numeri, tabella: [...tabella, ...sortOccupantsByName(liberi).map((p) => ({ n: null, p }))] };
}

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
 * Aggiunta a ogni stampa del fascicolo: niente numero di pagina, sfondi sempre stampati e
 * pagine ridotte quanto basta (297 mm × 0,96 = 285,1 mm, sotto i 288 disponibili) per non
 * produrre fogli bianchi.
 */
export const NUMERI_PAGINA_CSS =
  '@media print { html, body, main { background: #fff !important; } main, main * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } @page { size: A4 portrait; margin: 0 0 9mm 0; } .registro-wrap { margin: 0 auto; } .registro-pagina, .pagina-libera { zoom: 0.96; } }';
