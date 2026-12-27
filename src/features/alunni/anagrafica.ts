/**
 * File:        anagrafica.ts
 * Percorso:    src/features/alunni/anagrafica.ts
 * Ultima mod.: 20/12/2026
 * Scopo:       Regole pure dell'anagrafica alunni: anno scolastico, chiavi di confronto, abbinamento dei presenti all'elenco di classe.
 */
export type AlunnoClasse = { class_name: string; last_name: string; first_name: string };

/** Anno scolastico nel formato del database: "2026/2027". */
export const ANNO_RE = /^\d{4}\/\d{4}$/;

/** Testo senza accenti, minuscolo, solo lettere e cifre separate da uno spazio. */
export function chiaveTesto(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
/** "3A LI", "3a  li" e "3A-LI" sono la stessa classe. */
export const chiaveClasse = (s: string) => chiaveTesto(s).replace(/ /g, "");
/** Cognome e nome in qualunque ordine: "Rossi Mario" e "MARIO ROSSI" hanno la stessa chiave. */
export const chiaveNome = (s: string) => chiaveTesto(s).split(" ").filter(Boolean).sort().join(" ");

/** L'anno scolastico in corso: da settembre in poi è quello che inizia quest'anno. */
export function annoPredefinito(now: Date = new Date()): string {
  const y = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  return `${y}/${y + 1}`;
}

/** Anno scolastico di una sessione: quello salvato, altrimenti ricavato dalla data (regola di settembre). */
export function annoSessione(schoolYear: string | null | undefined, createdAt?: string): string {
  return (schoolYear && normalizzaAnno(schoolYear)) || annoPredefinito(createdAt ? new Date(createdAt) : new Date());
}

/** Prefisso per codici e nomi file: "2026/2027" -> "26-27_". */
export function prefissoAnno(schoolYear: string | null | undefined, createdAt?: string): string {
  const [a = "", b = ""] = annoSessione(schoolYear, createdAt).split("/");
  return `${a.slice(2)}-${b.slice(2)}_`;
}

/** Riconosce "2026/2027", "2026-2027", "2026/27", "a.s. 26/27" e simili. Null se non è un anno scolastico valido. */
export function normalizzaAnno(raw: string): string | null {
  const t = raw.trim();
  const long = /(?<!\d)(\d{4})\D{0,3}(\d{4})(?!\d)/.exec(t);
  if (long) return Number(long[2]) === Number(long[1]) + 1 ? `${long[1]}/${long[2]}` : null;
  const mid = /(?<!\d)(\d{4})\D{1,3}(\d{2})(?!\d)/.exec(t);
  if (mid) {
    const a = Number(mid[1]);
    return Number(mid[2]) === (a + 1) % 100 ? `${a}/${a + 1}` : null;
  }
  const short = /(?<!\d)(\d{2})\D{1,3}(\d{2})(?!\d)/.exec(t);
  if (short) {
    const a = 2000 + Number(short[1]);
    return Number(short[2]) === (a + 1) % 100 ? `${a}/${a + 1}` : null;
  }
  return null;
}

/** L'anno scolastico scritto nel nome del file, per esempio "2026-2027_Elenco_alunni.xls". */
export const annoDaNomeFile = (nome: string): string | null => normalizzaAnno(nome.replace(/\.[^.]+$/, ""));

export const nomeCompleto = (a: { last_name: string; first_name: string }) => `${a.last_name} ${a.first_name}`.replace(/\s+/g, " ").trim().toUpperCase();

export function alunniDellaClasse<T extends AlunnoClasse>(tutti: readonly T[], classe: string): T[] {
  const k = chiaveClasse(classe);
  return k ? tutti.filter((a) => chiaveClasse(a.class_name) === k) : [];
}

const alfabetico = (a: string, b: string) => a.localeCompare(b, "it", { sensitivity: "base" });

export type Abbinamento = { nomi: string[]; abbinati: number; nonAbbinati: string[]; assenti: number };

/**
 * Elenco nomi del registro. I presenti trovati nell'anagrafica prendono la forma ufficiale "COGNOME NOME";
 * gli altri restano come li ha scritti l'alunno. Con `tuttaLaClasse` si aggiungono anche gli assenti dell'anagrafica.
 */
export function abbinaPresenti(presenti: readonly string[], classe: readonly AlunnoClasse[], tuttaLaClasse: boolean): Abbinamento {
  const perChiave = new Map<string, string>();
  for (const a of classe) {
    const k = chiaveNome(`${a.last_name} ${a.first_name}`);
    if (!perChiave.has(k)) perChiave.set(k, nomeCompleto(a));
  }
  const usati = new Set<string>();
  const nonAbbinati: string[] = [];
  const nomi: string[] = [];
  for (const p of presenti) {
    const k = chiaveNome(p);
    const ufficiale = perChiave.get(k);
    if (ufficiale && !usati.has(k)) {
      usati.add(k);
      nomi.push(ufficiale);
    } else if (!ufficiale) {
      nonAbbinati.push(p.trim());
      nomi.push(p.trim().toUpperCase());
    }
  }
  const assentiNomi = [...perChiave.entries()].filter(([k]) => !usati.has(k)).map(([, n]) => n);
  if (tuttaLaClasse) nomi.push(...assentiNomi);
  return { nomi: nomi.sort(alfabetico), abbinati: usati.size, nonAbbinati, assenti: assentiNomi.length };
}
