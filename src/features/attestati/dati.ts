/* ==========================================================================
 * Titolo:         dati.ts
 * Revisione:      04
 * Data revisione: 30/12/2026
 * Percorso:       src/features/attestati/dati.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Regole pure degli attestati: idoneità, ore, progressivo, testi e nomi file.
 * Modifiche:      30/12/2026 - Corso specifico 4 ore (specifico_4h).
 *                 28/12/2026 - Corso Integrazione per cambio sede o mansione (FAI004).
 *                 Ruolo dalla qualifica in anagrafica; sesso ricavato dal codice fiscale.
 *                 29/12/2026: test sotto il 70% escluso salvo promozione.
 * ========================================================================== */
import { superaTest } from "@/features/registro/superamento";
import { chiaveClasse } from "@/features/alunni/anagrafica";
import { isPersonale, normalizzaClasse } from "@/features/alunni/qualifiche/qualifiche";
import { campiMancanti, schedeDiRiga, type SchedaAnagrafica } from "@/features/registro/controllo";
import { CORSI, type Blocco, type CorsoKind } from "@/features/registro/corsi";
import type { EsitoRiga, RigaReg } from "@/features/registro/ordine";

export const RIGA_VALIDITA =
  "L’attestato rilasciato ai sensi dell’art. 37 del D.Lgs. 81/08 e dell’Accordo del 17/04/2025 sancito in Conferenza permanente per i rapporti tra lo Stato, le Regioni e le Province Autonome di Trento e Bolzano è valido su tutto il territorio nazionale.";
export const RIGA_NORMA =
  "(ai sensi dell’art. 37 comma 2 del decreto legislativo 9 aprile 2008 n.81)";
/** Solo per l'avviso in finestra: non blocca e non toglie la spunta. */
export const SOGLIA_AVVISO = 0.7;

export type SchedaAttestato = SchedaAnagrafica & { sex?: string | null };
export type Consegna = { cf: string; submitted_at: string; score: number; domande: number };

const PROGRESSIVO = /^(?:(\d{2})_)?[A-Z0-9]+_S\d+$/;
export const codiceProgressivo = (codice: string) => PROGRESSIVO.test(codice.trim());

/** Ore teoriche dalla sigla (FSLP04 = 4, FAL006 = 6); senza sigla riconoscibile valgono quelle del tipo di corso. */
export function oreCorso(codice: string, kind: CorsoKind): { ore: number; daSigla: boolean } {
  const m = /^(?:\d{2}_)?[A-Z]+(\d{2,3})_S\d+$/.exec(codice.trim());
  const n = m ? Number(m[1]) : 0;
  return n > 0 ? { ore: n, daSigla: true } : { ore: CORSI[kind].ore, daSigla: false };
}
export const monteOre = (ore: number) =>
  `${String(ore).padStart(2, "0")}/${String(ore).padStart(2, "0")}`;

/** Nei casi di omocodia le cifre del codice fiscale diventano queste lettere (L = 0 … V = 9). */
const OMOCODIA = "LMNPQRSTUV";
const CF = /^[A-Z]{6}[\dLMNP-V]{2}[ABCDEHLMPRST][\dLMNP-V]{2}[A-Z][\dLMNP-V]{3}[A-Z]$/;

/** Giorno di nascita nel CF: 01-31 uomo, 41-71 donna. Null se non si capisce. */
function sessoDalCf(cf: string): "M" | "F" | null {
  const pulito = cf.replace(/\s+/g, "").toUpperCase();
  if (!CF.test(pulito)) return null;
  const giorno = Number(
    [...pulito.slice(9, 11)].map((c) => (/\d/.test(c) ? c : OMOCODIA.indexOf(c))).join(""),
  );
  return giorno >= 1 && giorno <= 31 ? "M" : giorno >= 41 && giorno <= 71 ? "F" : null;
}

/** Vale il codice fiscale; l'anagrafica solo se dal codice non si capisce. */
export const sessoAttestato = (scheda: SchedaAttestato | null) =>
  sessoDalCf(scheda?.fiscal_code ?? "") ?? scheda?.sex ?? null;

/** Vero se l'anagrafica riporta un sesso diverso da quello del codice fiscale. */
export function sessoDiscorde(scheda: SchedaAttestato | null): boolean {
  const dalCf = sessoDalCf(scheda?.fiscal_code ?? "");
  return !!dalCf && !!scheda?.sex && scheda.sex !== dalCf;
}

export function genere(sex: string | null | undefined): { sig: string; nato: string } {
  if (sex === "M") return { sig: "il Sig.", nato: "nato a" };
  if (sex === "F") return { sig: "la Sig.ra", nato: "nata a" };
  return { sig: "Sig./Sig.ra", nato: "nato/a a" };
}

const preposto = (kind: CorsoKind) => kind === "preposti" || kind === "aggiornamento_preposti";
/** Classi scolastiche (iniziano con un numero) = studenti; personale o senza classe = lavoratori. */
export const ruolo = (kind: CorsoKind, classe: string) =>
  preposto(kind)
    ? "Preposto"
    : /^\d/.test(chiaveClasse(classe))
      ? "Lavoratore-studente"
      : "Lavoratore";

export const sottotitoloAttestato = (kind: CorsoKind) =>
  kind === "base"
    ? "FORMAZIONE GENERALE"
    : kind === "specifico" || kind === "specifico_4h"
      ? "Formazione Specifica"
      : CORSI[kind].sottotitolo;

const due = (n: number) => String(n).padStart(2, "0");
/** "gg/mm/aaaa" nel fuso italiano. */
export function dataItaliana(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}
export const dataIso = (iso: string) => {
  const [g = "", m = "", a = ""] = dataItaliana(iso).split("/");
  return `${a}-${due(Number(m))}-${due(Number(g))}`;
};
export const dataNascita = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");

const ordineData = (d: string) => d.split("/").reverse().join("");
/** Date delle ore del registro: una sola oppure "dal … al …". */
export function periodo(
  blocchi: readonly Blocco[],
  riserva: string,
): { testo: string; ultima: string } {
  const date = [...new Set(blocchi.map((b) => b.data.trim()).filter(Boolean))].sort((a, b) =>
    ordineData(a).localeCompare(ordineData(b)),
  );
  if (!date.length) return { testo: riserva, ultima: riserva.split("–").at(-1)?.trim() ?? "" };
  const ultima = date.at(-1)!;
  return { testo: date.length > 1 ? `dal ${date[0]} al ${ultima}` : ultima, ultima };
}

export function modalita(blocchi: readonly Blocco[]): string {
  const lezioni = new Set(blocchi.flatMap((b) => b.lezioni));
  if (!lezioni.has("video")) return "in presenza";
  return lezioni.size > 1
    ? "in presenza e videoconferenza sincrona"
    : "in videoconferenza sincrona";
}

/** Solo gli argomenti spuntati in almeno un'ora, nell'ordine del Registro. */
export function argomentiSvolti(
  argomenti: readonly { n: number; testo: string }[],
  blocchi: readonly Blocco[],
): string[] {
  const spuntati = new Set(blocchi.flatMap((b) => b.argomenti));
  return argomenti.filter((a) => spuntati.has(a.n) && a.testo.trim()).map((a) => a.testo.trim());
}

export const progressivo = (codice: string, posizione: number, totale: number) =>
  `${codice.trim()}_${posizione}-${totale}`;

export type Voce = {
  key: string;
  posizione: number;
  totale: number;
  nome: string;
  classe: string;
  /** Qualifica o classe della persona, senza ripiego sulla classe del corso: decide il ruolo. */
  qualifica?: string;
  /** Fissato all'emissione; manca negli attestati emessi prima. */
  ruolo?: string;
  scheda: SchedaAttestato | null;
  consegna: Consegna | null;
  idoneo: boolean;
  /** Caso che il formatore deve ancora definire: va in coda all'elenco. */
  daDefinire: boolean;
  motivi: string[];
  avvisi: string[];
};

const cfPulito = (cf: string) => cf.replace(/\s+/g, "").toUpperCase();

/** L'ultima consegna di ogni codice fiscale. */
export function consegnePerCf(consegne: readonly Consegna[]): Map<string, Consegna> {
  const m = new Map<string, Consegna>();
  for (const c of consegne) {
    const cf = cfPulito(c.cf);
    const gia = m.get(cf);
    if (cf && (!gia || Date.parse(c.submitted_at) > Date.parse(gia.submitted_at))) m.set(cf, c);
  }
  return m;
}

/** Tutti gli iscritti, nell'ordine e con la posizione del Registro. */
export function voci(p: {
  righe: readonly RigaReg[];
  esiti: readonly Pick<EsitoRiga, "esito" | "frequentate">[];
  omonimi: readonly { posti: readonly number[] }[];
  anagrafica: readonly SchedaAttestato[];
  classeCorso: string;
  consegne: readonly Consegna[];
  recupero?: Record<string, "promosso" | "bocciato"> | undefined;
}): Voce[] {
  const perCf = consegnePerCf(p.consegne);
  const omonimi = new Set(p.omonimi.flatMap((o) => o.posti));
  return p.righe.map((r, i) => {
    const e = p.esiti[i]!;
    const schede = schedeDiRiga(r, p.anagrafica, p.classeCorso);
    const scheda =
      p.anagrafica.find((a) => a.fiscal_code === r.cf) ?? (schede.length === 1 ? schede[0]! : null);
    const cf = scheda?.fiscal_code ?? r.cf ?? "";
    const consegna = perCf.get(cfPulito(cf)) ?? null;
    const definire = [
      ...(omonimi.has(i) ? ["Omonimo da risolvere nel Registro"] : []),
      ...(e.esito === "da_decidere" ? ["Oltre il 10% di assenze (da decidere)"] : []),
      ...(e.esito === "parziale" ? ["Frequenza parziale"] : []),
    ];
    const motivi = [...definire];
    if (e.esito === "assente") motivi.push("Assente");
    else if (e.esito === "presente" && e.frequentate === 0)
      motivi.push("Nessuna presenza registrata");
    if (!consegna) motivi.push("Test non consegnato");
    // Basta una consegna sopra soglia, come nel fascicolo.
    const superato = p.consegne.some((c) => cfPulito(c.cf) === cfPulito(cf) && superaTest(c.score, c.domande));
    const recupero = p.recupero?.[r.key];
    if (consegna && !superato && recupero !== "promosso")
      motivi.push(recupero === "bocciato" ? "Bocciato dopo interrogazione" : "Test sotto il 70%: da interrogare");
    if (!scheda) motivi.push("Dati anagrafici incompleti: non in anagrafica");
    else if (campiMancanti(scheda).length)
      motivi.push(`Dati anagrafici incompleti: ${campiMancanti(scheda).join(", ")}`);
    const basso =
      consegna && consegna.domande > 0 && consegna.score / consegna.domande < SOGLIA_AVVISO;
    const qualifica = scheda?.class_name.trim() || r.classe || "";
    return {
      key: `${r.key}#${i}`,
      posizione: i + 1,
      totale: p.righe.length,
      nome: r.nome,
      classe: isPersonale(qualifica) ? normalizzaClasse(qualifica) : r.classe || p.classeCorso,
      qualifica,
      scheda,
      consegna,
      idoneo: motivi.length === 0,
      daDefinire: definire.length > 0,
      motivi,
      avvisi: basso && recupero === "promosso" ? [`Promosso dopo interrogazione: ${consegna.score}/${consegna.domande}`] : [],
    };
  });
}

/** Prima i casi chiari (ordine del Registro), in coda quelli da definire. */
export const perFinestra = (v: readonly Voce[]) => [
  ...v.filter((x) => !x.daDefinire),
  ...v.filter((x) => x.daDefinire),
];

const NOME_FILE: Record<CorsoKind, string> = {
  base: "Generale BASE",
  specifico: "Specifica",
  specifico_4h: "Specifica 4 ore",
  evacuazione: "Evacuazione",
  preposti: "Preposti",
  aggiornamento_specifico: "Aggiornamento Specifica",
  aggiornamento_preposti: "Aggiornamento Preposti",
  integrazione: "Integrazione Sede Mansione",
};

/** Senza accenti e caratteri vietati; spazi in "_". */
export const pulisci = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 _-]+/g, "")
    .trim()
    .replace(/\s+/g, "_");

export function annoCorso(codice: string, ultimaData: string): string {
  const aa = PROGRESSIVO.exec(codice.trim())?.[1];
  return aa ? `20${aa}` : (/\d{4}/.exec(ultimaData)?.[0] ?? "");
}

type Corso = { kind: CorsoKind; anno: string; classe: string; codice: string };
const unisci = (parti: string[]) => parti.map(pulisci).filter(Boolean).join("_");

/** Senza ".pdf": lo aggiunge il browser. */
export const nomeFileSingolo = (c: Corso, v: { nome: string; posizione: number; totale: number }) =>
  unisci([
    "06",
    NOME_FILE[c.kind],
    c.anno,
    v.nome,
    c.classe,
    progressivo(c.codice, v.posizione, v.totale),
  ]);
export const nomeFileTutti = (c: Corso) =>
  unisci(["06", NOME_FILE[c.kind], c.anno, c.classe, c.codice, "ATTESTATI"]);
