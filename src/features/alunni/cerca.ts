/* ==========================================================================
 * Titolo:         cerca.ts
 * Revisione:      01
 * Data revisione: 26/12/2026
 * Percorso:       src/features/alunni/cerca.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Ricerca per cognome e nome simili, in tutte le classi.
 * ========================================================================== */
import { chiaveTesto } from "./anagrafica";

type Persona = { last_name: string; first_name: string; fiscal_code: string; school_year: string };

/** Lettere da cambiare, togliere o aggiungere (due lettere scambiate contano una). */
function distanza(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(
        d[i - 1]![j]! + 1,
        d[i]![j - 1]! + 1,
        d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
    }
  return d[a.length]![b.length]!;
}

/** Quanto sono diverse due parole; null se non si somigliano. */
function diversita(cercata: string, trovata: string): number | null {
  if (cercata === trovata) return 0;
  if (cercata.length >= 3 && trovata.startsWith(cercata)) return 1;
  const ammessi = cercata.length >= 7 ? 2 : cercata.length >= 4 ? 1 : 0;
  const n = distanza(cercata, trovata);
  return n <= ammessi ? n + 1 : null;
}

function punteggio(cercate: readonly string[], parole: readonly string[]): number | null {
  // "De Luca" e "Deluca"
  if (cercate.join("") === parole.join("")) return 0;
  const libere = [...parole];
  let somma = 0;
  let trovate = 0;
  for (const c of cercate) {
    let meglio: { i: number; n: number } | null = null;
    libere.forEach((p, i) => {
      const n = diversita(c, p);
      if (n !== null && (!meglio || n < meglio.n)) meglio = { i, n };
    });
    const m = meglio as { i: number; n: number } | null;
    if (!m) continue;
    libere.splice(m.i, 1);
    somma += m.n;
    trovate++;
  }
  // Tutte le parole cercate, oppure tutte quelle della scheda (almeno due: secondo nome in più).
  return trovate === cercate.length || (trovate >= 2 && trovate === parole.length) ? somma : null;
}

/**
 * Persone con cognome e nome simili, in qualunque ordine. Una sola scheda per codice fiscale:
 * quella dell'anno indicato, altrimenti la più recente.
 */
export function cercaSimili<T extends Persona>(
  tutti: readonly T[],
  cognome: string,
  nome: string,
  anno: string,
  massimo = 8,
): T[] {
  const cercate = chiaveTesto(`${cognome} ${nome}`).split(" ").filter(Boolean);
  if (cercate.join("").length < 3) return [];
  const perCf = new Map<string, T>();
  for (const a of tutti) {
    const gia = perCf.get(a.fiscal_code);
    if (
      !gia ||
      a.school_year === anno ||
      (gia.school_year !== anno && a.school_year > gia.school_year)
    )
      perCf.set(a.fiscal_code, a);
  }
  return [...perCf.values()]
    .flatMap((a) => {
      const n = punteggio(cercate, chiaveTesto(`${a.last_name} ${a.first_name}`).split(" "));
      return n === null ? [] : [{ a, n }];
    })
    .sort(
      (x, y) =>
        x.n - y.n ||
        Number(y.a.school_year === anno) - Number(x.a.school_year === anno) ||
        x.a.last_name.localeCompare(y.a.last_name, "it"),
    )
    .slice(0, massimo)
    .map((x) => x.a);
}
