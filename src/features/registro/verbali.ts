/* ==========================================================================
 * Titolo:         verbali.ts
 * Revisione:      03
 * Data revisione: 25/12/2026
 * Percorso:       src/features/registro/verbali.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Monte ore dell'Aggiornamento preposti.
 * ========================================================================== */
import { CORSI, type CorsoKind } from "./corsi";

/**
 * DA ADEGUARE OGNI ANNO SCOLASTICO: progetto formativo e piano del corso (uguale per tutte le classi dell'anno).
 * Cambia solo qui: il resto del fascicolo non va toccato.
 */
export const PROGETTO_FORMATIVO = {
  approvato: "14/10/2025",
  protocollato: "14/10/2025",
  protocollo: "7661",
} as const;

export const ANNO_ACCORDO = "2025";

const TITOLO_CORSO = "CORSO DI FORMAZIONE IN MATERIA DI SALUTE E SICUREZZA SUL LAVORO";
const ACCORDO_VERIFICA = "(come da Accordo “Stato-Regioni” del 17/04/2025 con verifica di apprendimento )";
const MONTE_ORE: Record<CorsoKind, string> = { base: "04/04", specifico: "08/08", evacuazione: "02/02", preposti: "12/12", aggiornamento_specifico: "06/06", aggiornamento_preposti: "06/06" };

export type DatiVerbali = {
  kind: CorsoKind;
  classe: string;
  codiceCorso: string;
  periodo: string;
  titoloCorso: string;
  titoloLato: string;
  monteOre: string;
  ateco: string;
  organizzatore: string;
  sede: string;
  docente: string;
  firmaDocente: string;
  figura: string;
  datore: string;
  /** Immagine di intestazione da "Dati scuola". */
  intestazione?: string;
  firmaDigitale: string;
  luogo: string;
  modalita: string;
  iscritti: string;
  assenti: string;
  superati: string;
  approvato: string;
  protocollato: string;
  protocollo: string;
};

export function statoInizialeVerbali(p: { kind: CorsoKind; classe: string; codiceCorso: string; data: string; iscritti: number; presenti: number }): DatiVerbali {
  const def = CORSI[p.kind];
  return {
    kind: p.kind,
    classe: p.classe.trim(),
    codiceCorso: p.codiceCorso.trim(),
    periodo: p.data,
    titoloCorso: TITOLO_CORSO,
    titoloLato: `${def.sottotitolo.toUpperCase()} ${ACCORDO_VERIFICA}`,
    monteOre: MONTE_ORE[p.kind],
    ateco: "ATECO P 85 Istruzione",
    organizzatore: "Liceo Scientifico Statale “Gaspare Aselli”",
    sede: "Via Palestro, 31/a - 26100 Cremona (CR)",
    docente: "Dott. Ing. Nichetti Gian Battista",
    firmaDocente: "Nichetti Gian Battista",
    figura: "RSPP del Liceo Aselli Cremona",
    datore: "D.S. Prof.ssa Maria Grazia Nolli",
    firmaDigitale: "f.to digitalmente",
    luogo: "Cremona",
    modalita: "in presenza",
    iscritti: String(p.iscritti),
    assenti: String(Math.max(0, p.iscritti - p.presenti)),
    // Parte uguale ai presenti: l'esito del test non è nell'app, si corregge a mano.
    superati: String(p.presenti),
    approvato: PROGETTO_FORMATIVO.approvato,
    protocollato: PROGETTO_FORMATIVO.protocollato,
    protocollo: PROGETTO_FORMATIVO.protocollo,
  };
}

/** Nome del PDF, per esempio 26_FGLB04_S13_3C-LI_verbali. */
export function nomeFileVerbali(d: Pick<DatiVerbali, "codiceCorso" | "classe">): string {
  return `${d.codiceCorso}_${d.classe}_verbali`.replace(/[^A-Za-z0-9_-]+/g, "-");
}

/** Stampa: tutte le pagine A4 verticali, tranne il verbale (pagina 5) in orizzontale. */
export const VERBALI_PRINT_CSS =
  "@media print { @page { size: A4 portrait; margin: 0; } @page orizz { size: A4 landscape; margin: 0; } .registro-wrap { zoom: 1 !important; box-shadow: none !important; } .registro-pagina { break-after: page; } .registro-pagina.ultima { break-after: auto; } .registro-pagina.orizzontale { page: orizz; } }";

/** Nome del PDF unico, per esempio 26_FGLB04_S13_3C-LI_registro-verbali. */
export const nomeFileFascicolo = (d: Pick<DatiVerbali, "codiceCorso" | "classe">) => nomeFileVerbali(d).replace(/_verbali$/, "_registro-verbali");

/** Numeri del verbale presi dalle spunte del Registro. */
export function conteggiVerbali(esiti: readonly { esito: string }[]): Pick<DatiVerbali, "iscritti" | "assenti" | "superati"> {
  const quanti = (e: string) => String(esiti.filter((x) => x.esito === e).length);
  return { iscritti: String(esiti.length), assenti: quanti("assente"), superati: quanti("presente") };
}

/** Registro e Verbali in un solo PDF: A4 verticale, il verbale in orizzontale, senza pagine bianche. */
export const FASCICOLO_PRINT_CSS =
  "@media print { @page { size: A4 portrait; margin: 0; } @page orizz { size: A4 landscape; margin: 0; } html, body, main { background: #fff !important; } .registro-wrap { zoom: 1 !important; box-shadow: none !important; } .registro-pagina, .pagina-libera { break-after: page; } .pagina-nuova { break-before: page; } .registro-pagina.orizzontale { page: orizz; } .ultima-stampa { break-after: auto !important; } }";
