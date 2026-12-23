/**
 * File:        importa.ts
 * Percorso:    src/features/alunni/importa.ts
 * Ultima mod.: 20/12/2026
 * Scopo:       Lettura e controllo dell'elenco alunni da Excel (righe già lette dal foglio): colonne riconosciute per nome, controlli, doppioni.
 */
import { chiaveTesto, normalizzaAnno } from "./anagrafica";
import { normalizzaClasse } from "./qualifiche/qualifiche";
import type { SchedaForm } from "./scheda";

export const MAX_RIGHE_INVIO = 500;
export const CF_RE = /^[A-Z0-9]{16}$/;
const NOME_MAX = 80;
const CLASSE_MAX = 30;

export type AlunnoRiga = {
  class_name: string;
  last_name: string;
  first_name: string;
  fiscal_code: string;
  birth_place: string | null;
  birth_date: string | null;
  sex: "M" | "F" | null;
  school: string | null;
};
export type ErroreRiga = { riga: number; motivo: string; dati: Partial<SchedaForm> };
export type Lettura =
  | { ok: true; alunni: AlunnoRiga[]; errori: ErroreRiga[]; doppioni: number; annoNelFile: string | null; righeLette: number }
  | { ok: false; messaggio: string };

type Campo = "cognome" | "nome" | "classe" | "cf" | "luogo" | "data" | "sesso" | "scuola" | "anno";

/** Intestazioni accettate per ogni colonna (già senza accenti né punteggiatura). */
const SINONIMI: Record<Campo, readonly string[]> = {
  cognome: ["cognome"],
  nome: ["nome"],
  classe: ["classe"],
  cf: ["codice fiscale", "codicefiscale", "cod fiscale", "cf", "c f"],
  luogo: ["luogo di nascita", "luogo nascita", "nato a", "nata a", "nato a nata a", "comune di nascita", "comune nascita"],
  data: ["data di nascita", "data nascita", "nato il", "nata il", "nato il nata il", "il"],
  sesso: ["sesso", "sex", "genere"],
  scuola: ["scuola"],
  anno: ["anno scolastico", "a s", "as"],
};

const pulisci = (v: unknown): string => (v == null ? "" : typeof v === "string" ? v : v instanceof Date ? "" : String(v)).replace(/\s+/g, " ").trim();

function dataValida(y: number, m: number, d: number): string | null {
  const now = new Date().getFullYear();
  if (y < 1900 || y > now || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  const two = (n: number) => String(n).padStart(2, "0");
  return `${y}-${two(m)}-${two(d)}`;
}

/** Data di nascita da testo "gg/mm/aaaa", da "aaaa-mm-gg", da cella data di Excel o da numero seriale. Null se non è una data. */
export function parseData(v: unknown): string | null {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    // Mezzogiorno: tiene la data giusta qualunque sia il fuso con cui la libreria ha costruito la cella.
    const d = new Date(v.getTime() + 12 * 3_600_000);
    return dataValida(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  if (typeof v === "number") {
    if (v < 1 || v > 80_000) return null;
    const d = new Date(Math.round((v - 25569) * 86_400_000));
    return dataValida(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  const t = pulisci(v);
  const it = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t);
  if (it) {
    let y = Number(it[3]);
    if (it[3]!.length === 2) y += y <= new Date().getFullYear() % 100 ? 2000 : 1900;
    return dataValida(y, Number(it[2]), Number(it[1]));
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  return iso ? dataValida(Number(iso[1]), Number(iso[2]), Number(iso[3])) : null;
}

const sesso = (v: string): "M" | "F" | null => {
  const k = chiaveTesto(v);
  return k === "m" || k === "maschio" ? "M" : k === "f" || k === "femmina" ? "F" : null;
};

/** Trova la riga delle intestazioni (entro le prime 20) e le colonne di ogni campo. Una colonna può comparire due volte (es. "Classe"). */
function trovaIntestazione(rows: readonly (readonly unknown[])[]): { riga: number; col: Partial<Record<Campo, number[]>> } | null {
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const col: Partial<Record<Campo, number[]>> = {};
    (rows[i] ?? []).forEach((cell, c) => {
      const k = chiaveTesto(pulisci(cell));
      if (!k) return;
      for (const campo of Object.keys(SINONIMI) as Campo[]) {
        if (SINONIMI[campo].includes(k)) (col[campo] ??= []).push(c);
      }
    });
    if (col.cognome && col.nome && col.cf) return { riga: i, col };
  }
  return null;
}

/** Controlla le righe del foglio e le trasforma in alunni pronti per il database. Le righe vuote (separatori tra le classi) si saltano. */
export function leggiTabella(rows: readonly (readonly unknown[])[]): Lettura {
  const head = trovaIntestazione(rows);
  if (!head) return { ok: false, messaggio: "Non trovo le colonne Cognome, Nome e Codice fiscale nelle prime righe del foglio." };
  const { col } = head;
  const cella = (r: readonly unknown[], campo: Campo): unknown => {
    for (const c of col[campo] ?? []) {
      const v = r[c];
      if (v != null && !(typeof v === "string" && v.trim() === "")) return v;
    }
    return "";
  };
  const testo = (r: readonly unknown[], campo: Campo) => pulisci(cella(r, campo));

  const errori: ErroreRiga[] = [];
  const perCf = new Map<string, AlunnoRiga>();
  const anni = new Set<string>();
  let doppioni = 0;
  let righeLette = 0;

  for (let i = head.riga + 1; i < rows.length; i++) {
    const r = rows[i] ?? [];
    const riga = i + 1;
    const cognome = testo(r, "cognome");
    const nome = testo(r, "nome");
    const cfRaw = testo(r, "cf").replace(/\s/g, "").toUpperCase();
    if (!cognome && !nome && !cfRaw) continue;
    righeLette++;
    const classe = normalizzaClasse(testo(r, "classe"));
    const rawData = cella(r, "data");
    const data = rawData === "" ? null : parseData(rawData);
    const problemi: string[] = [];
    if (!cognome || !nome) problemi.push("manca cognome o nome");
    if (cognome.length > NOME_MAX || nome.length > NOME_MAX) problemi.push("cognome o nome troppo lungo");
    if (!classe) problemi.push("manca la classe");
    else if (classe.length > CLASSE_MAX) problemi.push("classe troppo lunga");
    if (!CF_RE.test(cfRaw)) problemi.push(cfRaw ? `codice fiscale non valido (${cfRaw})` : "manca il codice fiscale");
    if (rawData !== "" && !data) problemi.push("data di nascita non valida");
    const annoRiga = testo(r, "anno");
    if (annoRiga) {
      const a = normalizzaAnno(annoRiga);
      if (a) anni.add(a);
      else problemi.push(`anno scolastico non valido (${annoRiga})`);
    }
    if (problemi.length) {
      errori.push({ riga, motivo: problemi.join("; "), dati: { class_name: classe, last_name: cognome, first_name: nome, fiscal_code: cfRaw, birth_place: testo(r, "luogo"), birth_date: data ?? pulisci(rawData), sex: sesso(testo(r, "sesso")) ?? "" } });
      continue;
    }
    if (perCf.has(cfRaw)) doppioni++;
    perCf.set(cfRaw, {
      class_name: classe,
      last_name: cognome,
      first_name: nome,
      fiscal_code: cfRaw,
      birth_place: testo(r, "luogo") || null,
      birth_date: data,
      sex: sesso(testo(r, "sesso")),
      school: testo(r, "scuola") || null,
    });
  }

  if (anni.size > 1) return { ok: false, messaggio: `Il file contiene più anni scolastici (${[...anni].join(", ")}): importa un anno alla volta.` };
  if (perCf.size === 0 && errori.length === 0) return { ok: false, messaggio: "Nel foglio non ci sono alunni sotto le intestazioni." };
  return { ok: true, alunni: [...perCf.values()], errori, doppioni, annoNelFile: [...anni][0] ?? null, righeLette };
}

/** Conta gli alunni per classe, in ordine alfabetico: la tabella dell'anteprima. */
export function perClasse(alunni: readonly AlunnoRiga[]): { classe: string; n: number }[] {
  const m = new Map<string, number>();
  for (const a of alunni) m.set(a.class_name, (m.get(a.class_name) ?? 0) + 1);
  return [...m.entries()].map(([classe, n]) => ({ classe, n })).sort((a, b) => a.classe.localeCompare(b.classe, "it", { numeric: true }));
}

/** Gruppi da inviare al database: ogni invio è atomico e accetta al massimo 500 righe. */
export function aBlocchi<T>(items: readonly T[], size = MAX_RIGHE_INVIO): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
