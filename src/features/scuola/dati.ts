/* File: src/features/scuola/dati.ts | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: dati scuola con versioni "valido dal" */
export type Docente = { titolo: string; nome: string; ruolo: string };
export type DatiScuola = {
  scuola: string; indirizzo: string; localita: string; email: string; telefono: string;
  dirigente: string; docenti: Docente[];
  /** Immagine completa (data URL); vuota = quella già presente nel programma. */
  intestazione: string;
  /** Progetto formativo e piano del corso: unico punto in cui stanno questi valori. */
  approvato: string; protocollato: string; protocollo: string;
};
export type Versione = { valid_from: string; data: DatiScuola };
export const INIZIO = "1900-01-01";

export const PREDEFINITI: DatiScuola = {
  scuola: "Liceo Scientifico Statale “Gaspare Aselli”",
  indirizzo: "Via Palestro, 31/a - 26100 Cremona (CR)",
  localita: "Cremona",
  email: "crps01000v@istruzione.it",
  telefono: "0372/22051",
  dirigente: "D.S. Prof.ssa Maria Grazia Nolli",
  docenti: [{ titolo: "Dott. Ing.", nome: "Nichetti Gian Battista", ruolo: "RSPP del Liceo Aselli Cremona" }],
  intestazione: "",
  approvato: "14/10/2025",
  protocollato: "14/10/2025",
  protocollo: "7661",
};

const ordinate = (v: Versione[]) => [...v].sort((a, b) => a.valid_from.localeCompare(b.valid_from));

/** La versione in vigore alla data (AAAA-MM-GG). */
export function valida(versioni: Versione[], data: string): DatiScuola {
  const v = ordinate(versioni);
  return { ...PREDEFINITI, ...(v.filter((x) => x.valid_from <= data).at(-1) ?? v[0])?.data };
}

/** Righe da salvare. `dal` nullo = la modifica vale per tutto; si cambiano solo i campi modificati. */
export function applica(versioni: Versione[], cambi: Partial<DatiScuola>, dal: string | null): Versione[] {
  const base = versioni.length ? versioni : [{ valid_from: INIZIO, data: PREDEFINITI }];
  const cambia = (v: Versione): Versione => ({ ...v, data: { ...v.data, ...cambi } });
  if (!dal) return base.map(cambia);
  const nuova = { valid_from: dal, data: { ...valida(base, dal), ...cambi } };
  return [...(versioni.length ? [] : base), nuova, ...base.filter((v) => v.valid_from > dal).map(cambia)];
}

const conTitolo = (d?: Docente) => [d?.titolo, d?.nome].filter(Boolean).join(" ");

export function campiRegistro(d: DatiScuola) {
  return { organizzatore: d.scuola, sede: `Sede del corso ${d.indirizzo}`, luogo: d.localita, datore: d.dirigente,
    docente: conTitolo(d.docenti[0]), intestazione: d.intestazione };
}

export function campiVerbali(d: DatiScuola) {
  return { ...campiRegistro(d), sede: d.indirizzo, firmaDocente: d.docenti[0]?.nome ?? "", figura: d.docenti[0]?.ruolo ?? "",
    approvato: d.approvato, protocollato: d.protocollato, protocollo: d.protocollo };
}
