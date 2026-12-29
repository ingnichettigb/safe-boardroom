/* ==========================================================================
 * Titolo:         recupero.ts
 * Revisione:      01
 * Data revisione: 29/12/2026
 * Percorso:       src/features/presenze/predisposizione/recupero/recupero.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Email assenti: corsi adatti al recupero e date nel testo.
 * ========================================================================== */
import { fasciaOraria, nomeIncontro, type Incontro } from "@/features/agenda/agenda";
import { dataIt } from "@/features/date-previste/testo/testo";
import { TITOLO_DATE } from "@/lib/email-assenti";

export const MASSIMO_DATE = 2;
export type SessioneRecupero = {
  id: string;
  course_kind?: string | null;
  sitting?: number;
  first_session_id?: string | null;
};

/** Data delle assenze: «Svolto il», altrimenti la prima presenza, altrimenti oggi. */
export function dataAssenze(svoltoIl: string | null | undefined, arrivi: readonly string[]) {
  if (svoltoIl) return new Date(`${svoltoIl}T12:00:00`);
  return new Date([...arrivi].sort()[0] ?? Date.now());
}

/** Corsi futuri, dello stesso tipo e della stessa seduta, diversi da quello mancato. */
export function corsiDiRecupero(
  incontri: readonly Incontro[],
  s: SessioneRecupero,
  oggi: string,
): Incontro[] {
  const seduta = s.sitting ?? 1;
  const mio = seduta > 1 ? (s.first_session_id ?? s.id) : s.id;
  return incontri.filter(
    (i) =>
      i.gruppo === "prossimi" &&
      i.stato !== "cestino" &&
      i.data > oggi &&
      i.corsoId !== mio &&
      // Senza tipo di corso non si può filtrare: si mostrano tutti.
      (!s.course_kind || (i.riferimento.course_kind === s.course_kind && i.seduta === seduta)),
  );
}

export function descrizione(i: Incontro) {
  const ora = fasciaOraria(i);
  return [dataIt(i.data), ora && `ore ${ora}`, `corso ${nomeIncontro(i)}`, i.aula && `aula ${i.aula}`]
    .filter(Boolean)
    .join(", ");
}

const RIGA = /^Data \d+: /;
export const scritto = (testo: string, i: Incontro) =>
  testo.split("\n").some((r) => r.replace(RIGA, "") === descrizione(i) && RIGA.test(r));

/**
 * Aggiunge o toglie la riga del corso, lasciando intatto il resto del testo.
 * Null se ci sono già due date.
 */
export function cambiaData(testo: string, i: Incontro): string | null {
  let righe = testo.split("\n");
  if (scritto(testo, i)) {
    righe = righe.filter((r) => !(RIGA.test(r) && r.replace(RIGA, "") === descrizione(i)));
  } else {
    const date = righe.flatMap((r, k) => (RIGA.test(r) ? [k] : []));
    if (date.length >= MASSIMO_DATE) return null;
    let dopo = date.at(-1) ?? righe.indexOf(TITOLO_DATE);
    if (dopo < 0) {
      // Il titolo è stato cancellato a mano: si rimette in fondo.
      righe = [...testo.trimEnd().split("\n"), "", TITOLO_DATE];
      dopo = righe.length - 1;
    }
    righe.splice(dopo + 1, 0, `Data 0: ${descrizione(i)}`);
  }
  let n = 0;
  return righe.map((r) => (RIGA.test(r) ? r.replace(RIGA, `Data ${++n}: `) : r)).join("\n");
}
