/* ==========================================================================
 * Titolo:         stato.ts
 * Revisione:      01
 * Data revisione: 25/12/2026
 * Percorso:       src/features/agenda/inviti/stato.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 2): quali inviti spediti vanno aggiornati o annullati.
 * ========================================================================== */
import { nomeIncontro, type Incontro } from "../agenda";

/** Riga di invite_log. planned_date vuota = invito annullato (resta per la numerazione). */
export type RigaInvito = {
  course_id: string;
  sitting: number;
  email: string;
  sequence: number;
  planned_date: string;
  planned_time: string;
  room: string;
};

export type InvitoSpedito = {
  chiave: string;
  corsoId: string;
  seduta: number;
  /** null se la seduta o il corso non ci sono più. */
  incontro: Incontro | null;
  righe: RigaInvito[];
  stato: "ok" | "aggiornare" | "annullare";
};

export const orarioInvito = (i: Incontro) => (i.dalle && i.alle ? `${i.dalle}-${i.alle}` : "");

const diversa = (r: RigaInvito, i: Incontro) =>
  r.planned_date !== i.data || r.planned_time !== orarioInvito(i) || r.room !== i.aula;

/**
 * Raggruppa per seduta gli inviti ancora validi. Quelli di incontri svolti o ormai passati non
 * compaiono. Per "aggiornare" restano solo le righe dei destinatari rimasti indietro.
 */
export function invitiSpediti(
  registro: readonly RigaInvito[],
  incontri: readonly Incontro[],
  oggi: string,
): InvitoSpedito[] {
  const gruppi = new Map<string, RigaInvito[]>();
  for (const r of registro) {
    if (!r.planned_date) continue;
    const chiave = `${r.course_id}:${r.sitting}`;
    gruppi.set(chiave, [...(gruppi.get(chiave) ?? []), r]);
  }
  const esito: InvitoSpedito[] = [];
  for (const [chiave, righe] of gruppi) {
    const { course_id: corsoId, sitting: seduta } = righe[0]!;
    const suoi = incontri.filter((i) => i.corsoId === corsoId && i.seduta === seduta);
    const incontro = suoi.find((i) => i.stato !== "cestino") ?? null;
    if (incontro?.gruppo === "svolti") continue;
    const invitatiFuturi = righe.some((r) => r.planned_date >= oggi);
    const voce = { chiave, corsoId, seduta, incontro };
    if (!incontro?.data) {
      if (invitatiFuturi) esito.push({ ...voce, righe, stato: "annullare" });
      continue;
    }
    const indietro = incontro.data >= oggi ? righe.filter((r) => diversa(r, incontro)) : [];
    if (indietro.length) esito.push({ ...voce, righe: indietro, stato: "aggiornare" });
    else if (invitatiFuturi || incontro.data >= oggi) esito.push({ ...voce, righe, stato: "ok" });
  }
  return esito;
}

export function nomeInvito(v: InvitoSpedito) {
  const corso = v.incontro ? nomeIncontro(v.incontro) : "Corso non più in agenda";
  return `${corso} · seduta ${v.seduta}`;
}
