/* ==========================================================================
 * Titolo:         verbali.ts
 * Revisione:      06
 * Data revisione: 31/12/2026
 * Percorso:       src/features/registro/verbali.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      31/12/2026 - Nomi PDF maiuscoli secondo le quattro spunte degli allegati.
 *                 30/12/2026 - Corso specifico 4 ore (specifico_4h).
 *                 28/12/2026 - Corso Integrazione per cambio sede o mansione (FAI004).
 *                 Monte ore dell'Aggiornamento preposti.
 * ========================================================================== */
import { CORSI, type CorsoKind } from "./corsi";
import { PREDEFINITI } from "@/features/scuola/dati";
import { ACCORDO_CORSO } from "./TitoloCorso";

export const ANNO_ACCORDO = "2025";

const TITOLO_CORSO = "CORSO DI FORMAZIONE IN MATERIA DI SALUTE E SICUREZZA SUL LAVORO";
const MONTE_ORE: Record<CorsoKind, string> = { base: "04/04", specifico: "08/08", specifico_4h: "04/04", evacuazione: "02/02", preposti: "12/12", aggiornamento_specifico: "06/06", aggiornamento_preposti: "06/06", integrazione: "04/04" };

export type DatiVerbali = {
  kind: CorsoKind;
  classe: string;
  codiceCorso: string;
  periodo: string;
  titoloCorso: string;
  sottotitolo: string;
  accordo: string;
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
  /** Prefisso dell'anno scolastico per il nome del PDF, es. "26-27_". */
  prefisso?: string;
};

export function statoInizialeVerbali(p: { kind: CorsoKind; classe: string; codiceCorso: string; data: string; iscritti: number; presenti: number }): DatiVerbali {
  const def = CORSI[p.kind];
  return {
    kind: p.kind,
    classe: p.classe.trim(),
    codiceCorso: p.codiceCorso.trim(),
    periodo: p.data,
    titoloCorso: TITOLO_CORSO,
    sottotitolo: def.sottotitolo,
    accordo: def.accordo ?? ACCORDO_CORSO,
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
    approvato: PREDEFINITI.approvato,
    protocollato: PREDEFINITI.protocollato,
    protocollo: PREDEFINITI.protocollo,
  };
}

/** Nome del PDF, per esempio 26_FGLB04_S13_3C-LI_verbali. */
export function nomeFileVerbali(d: Pick<DatiVerbali, "codiceCorso" | "classe" | "prefisso">): string {
  return `${d.prefisso ?? ""}${d.codiceCorso}_${d.classe}_verbali`.replace(/[^A-Za-z0-9_-]+/g, "-");
}

/** Stampa: tutte le pagine A4 verticali. */
export const VERBALI_PRINT_CSS =
  "@media print { @page { size: A4 portrait; margin: 0; } .registro-wrap { zoom: 1 !important; box-shadow: none !important; } .registro-pagina { break-after: page; } .registro-pagina.ultima { break-after: auto; } }";

/** Le quattro spunte passate devono essere già limitate agli allegati disponibili. */
export function nomeFileRegistro(
  d: Pick<DatiVerbali, "codiceCorso" | "classe" | "prefisso">,
  spunte: readonly [boolean, boolean, boolean, boolean],
  conVerbali = false,
): string {
  const n = spunte.filter(Boolean).length;
  const suffisso = n === 4 ? "FASCICOLO" : n > 0 || conVerbali ? "REGISTRO-VERBALI" : "REGISTRO";
  return `${d.prefisso ?? ""}${d.codiceCorso}_${d.classe}_${suffisso}`.replace(/[^A-Za-z0-9_-]+/g, "-");
}

/** Nome del PDF unico Registro + Verbali, senza allegati selezionati. */
export const nomeFileFascicolo = (d: Pick<DatiVerbali, "codiceCorso" | "classe" | "prefisso">) => nomeFileRegistro(d, [false, false, false, false], true);

/** Numeri del verbale presi dalle spunte del Registro. */
export function conteggiVerbali(esiti: readonly { esito: string }[]): Pick<DatiVerbali, "iscritti" | "assenti" | "superati"> {
  const quanti = (e: string) => String(esiti.filter((x) => x.esito === e).length);
  return { iscritti: String(esiti.length), assenti: quanti("assente"), superati: quanti("presente") };
}

/** Registro e Verbali in un solo PDF: tutto A4 verticale, senza pagine bianche. */
export const FASCICOLO_PRINT_CSS =
  "@media print { @page { size: A4 portrait; margin: 0; } html, body, main { background: #fff !important; } .registro-wrap { zoom: 1 !important; box-shadow: none !important; } .registro-pagina, .pagina-libera { break-after: page; } .ultima-stampa { break-after: auto !important; } }";
