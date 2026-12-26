/* ==========================================================================
 * Titolo:         agenda.ts
 * Revisione:      02
 * Data revisione: 26/12/2026
 * Percorso:       src/features/agenda/agenda.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Agenda (fase 2): logica pura di incontri, gruppi e avvisi.
 *                 02: fasciaOraria per calendario e stampa del mese.
 * ========================================================================== */
import { seduteDelCorso } from "@/features/registro/use-sedute";
import type { Session } from "@/lib/safeboard";

/** planned_rooms è assente finché non si esegue aule_previste.sql. */
export type SessioneAgenda = Session;
export type Presenza = { session_id: string; created_at: string };

export const GRUPPI = [
  { id: "prossimi", titolo: "Prossimi" },
  { id: "confermare", titolo: "Da confermare" },
  { id: "pianificare", titolo: "Da pianificare" },
  { id: "svolti", titolo: "Svolti" },
] as const;
export type Gruppo = (typeof GRUPPI)[number]["id"];

export type Incontro = {
  chiave: string;
  corsoId: string;
  seduta: number;
  sedute: number;
  stato: "creata" | "non-creata" | "cestino";
  /** Sessione di questa seduta; null se non ancora creata o nel cestino. */
  sessione: SessioneAgenda | null;
  /** Prima seduta del corso, se attiva: serve per cambiare le date e creare le successive. */
  prima: SessioneAgenda | null;
  /** Sessione da cui leggere classe, codice e titolo. */
  riferimento: SessioneAgenda;
  gruppo: Gruppo;
  /** Date in formato aaaa-mm-gg, vuote se assenti. */
  data: string;
  dalle: string;
  alle: string;
  aula: string;
  daVerificare: boolean;
  mancanti: ("data" | "orario" | "aula")[];
  sovrapposizioni: { con: string; stessaAula: boolean }[];
};

const fusoRoma = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
/** Il giorno (aaaa-mm-gg) di un istante, nel fuso italiano. */
export const giornoRoma = (istante: Date) => fusoRoma.format(istante);

/** Data proposta per «Segna svolto»: quella prevista, ma mai futura. */
export const dataProposta = (prevista: string, oggi: string) =>
  prevista && prevista <= oggi ? prevista : oggi;

export function gruppoDi(x: {
  svoltoIl: string;
  presenze: boolean;
  prevista: string;
  oggi: string;
}): { gruppo: Gruppo; daVerificare: boolean } {
  const esito = (gruppo: Gruppo, daVerificare = false) => ({ gruppo, daVerificare });
  if (x.svoltoIl) return esito("svolti");
  if (x.presenze && x.prevista > x.oggi) return esito("prossimi", true);
  if (x.presenze) return esito("svolti");
  if (!x.prevista) return esito("pianificare");
  return esito(x.prevista >= x.oggi ? "prossimi" : "confermare");
}

export const nomeIncontro = (i: Incontro) =>
  [i.riferimento.class_name, i.riferimento.course_code].filter(Boolean).join(" · ") ||
  i.riferimento.title ||
  i.riferimento.code;

/** Orario da mostrare nel calendario; vuoto se manca l'inizio. */
export const fasciaOraria = (i: Pick<Incontro, "dalle" | "alle">) =>
  !i.dalle ? "" : i.alle ? `${i.dalle}–${i.alle}` : i.dalle;

const normale = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/** Segna le sovrapposizioni tra corsi diversi: stesso giorno, entrambi con orario completo. Gli estremi che si toccano non contano. */
function segnaSovrapposizioni(incontri: Incontro[]) {
  const conOrario = incontri.filter(
    (i) =>
      (i.gruppo === "prossimi" || i.gruppo === "confermare") &&
      i.stato !== "cestino" &&
      i.data &&
      i.dalle &&
      i.alle,
  );
  for (const [k, a] of conOrario.entries()) {
    for (const b of conOrario.slice(k + 1)) {
      if (a.corsoId === b.corsoId || a.data !== b.data || !(a.dalle < b.alle && b.dalle < a.alle))
        continue;
      const stessaAula = !!a.aula && normale(a.aula) === normale(b.aula);
      a.sovrapposizioni.push({ con: nomeIncontro(b), stessaAula });
      b.sovrapposizioni.push({ con: nomeIncontro(a), stessaAula });
    }
  }
}

export function costruisciIncontri(
  sessioni: readonly SessioneAgenda[],
  presenze: readonly Presenza[],
  oggi: string,
): Incontro[] {
  // Se nessuna riga ha la colonna, la fase 1 non è ancora attiva: non si segnala «manca aula».
  const conAule = sessioni.some((s) => s.planned_rooms !== undefined);
  const primoArrivo = new Map<string, string>();
  for (const p of presenze) {
    const prima = primoArrivo.get(p.session_id);
    if (!prima || Date.parse(p.created_at) < Date.parse(prima))
      primoArrivo.set(p.session_id, p.created_at);
  }

  const corsi = new Map<string, SessioneAgenda[]>();
  for (const s of sessioni) {
    const id = (s.sitting ?? 1) > 1 ? (s.first_session_id ?? s.id) : s.id;
    corsi.set(id, [...(corsi.get(id) ?? []), s]);
  }

  const incontri: Incontro[] = [];
  for (const [corsoId, righe] of corsi) {
    const attive = righe.filter((s) => !s.deleted_at);
    if (!attive.length) continue;
    const prima = attive.find((s) => s.id === corsoId) ?? null;
    const base = prima ?? attive[0]!;
    const sedute = Math.max(seduteDelCorso(base.course_kind), ...righe.map((s) => s.sitting ?? 1));

    for (let n = 1; n <= sedute; n++) {
      const diQuesta = righe.filter((s) => (s.sitting ?? 1) === n);
      const vive = diQuesta.filter((s) => !s.deleted_at);
      // La prima seduta cestinata o eliminata non compare; le successive sì.
      if (n === 1 && !vive.length) continue;
      const elenco = vive.length ? vive : [null];
      for (const sessione of elenco) {
        const stato = sessione ? "creata" : diQuesta.length ? "cestino" : "non-creata";
        const fonte = sessione ?? diQuesta[0] ?? base;
        const valore = (campo: "planned_dates" | "planned_times" | "planned_rooms") =>
          fonte[campo]?.[n - 1] || base[campo]?.[n - 1] || "";
        const prevista = valore("planned_dates");
        const [dalle = "", alle = ""] = valore("planned_times").split("-");
        const aula = valore("planned_rooms").trim();
        const svoltoIl = sessione?.held_date ?? "";
        const arrivo = sessione ? primoArrivo.get(sessione.id) : undefined;
        const { gruppo, daVerificare } = gruppoDi({ svoltoIl, presenze: !!arrivo, prevista, oggi });
        const data =
          gruppo === "svolti"
            ? svoltoIl || (arrivo ? giornoRoma(new Date(arrivo)) : prevista)
            : prevista;
        const mancanti: Incontro["mancanti"] = [];
        if (gruppo !== "svolti" && stato !== "cestino") {
          if (!prevista) mancanti.push("data");
          if (!dalle || !alle) mancanti.push("orario");
          if (conAule && !aula) mancanti.push("aula");
        }
        incontri.push({
          chiave: sessione?.id ?? `${corsoId}:${n}`,
          corsoId,
          seduta: n,
          sedute,
          stato,
          sessione,
          prima,
          riferimento: sessione ?? base,
          gruppo,
          data,
          dalle,
          alle,
          aula,
          daVerificare,
          mancanti,
          sovrapposizioni: [],
        });
      }
    }
  }
  segnaSovrapposizioni(incontri);

  // In ordine di data e ora; gli svolti dal più recente.
  const chiave = (i: Incontro) =>
    `${i.data || "9999"} ${i.dalle || "99"} ${nomeIncontro(i)} ${i.seduta}`;
  return incontri.sort(
    (a, b) =>
      (a.gruppo === "svolti" && b.gruppo === "svolti" ? -1 : 1) *
      chiave(a).localeCompare(chiave(b), "it", { numeric: true }),
  );
}
