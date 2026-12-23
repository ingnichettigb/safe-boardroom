/**
 * File:        corsi.ts
 * Percorso:    src/features/registro/corsi.ts
 * Ultima mod.: 20/12/2026
 * Scopo:       Definizione dei corsi (Base, Specifico, Evacuazione), stato iniziale modificabile del registro, regole pure.
 */
export const MAX_ALUNNI = 35;
export const BLOCCHI_PER_FOGLIO = 4;

export type CorsoKind = "base" | "specifico" | "evacuazione";
export type Lezione = "presenza" | "video" | "gruppo" | "pratica";

export const LEZIONI: readonly { id: Lezione; label: string }[] = [
  { id: "presenza", label: "Lezione Presenza" },
  { id: "video", label: "Video conferenza sincrona" },
  { id: "gruppo", label: "Esercitazione di Gruppo" },
  { id: "pratica", label: "Eserc. Pratica" },
];

export type Argomento = { n: number; testo: string; trattato: boolean };
export type Blocco = { data: string; dalle: string; alle: string; lezioni: Lezione[]; argomenti: number[]; test: boolean };
export type Riga = { nome: string; classe: string | null; /** Presente a una sola delle due sedute. */ asterisco?: boolean };
export type Esito = "" | "tutti" | "alcuni";

export type DatiRegistro = {
  kind: CorsoKind;
  classe: string;
  codice: string;
  etichetta: string;
  titoloCorso: string;
  sottotitolo: string;
  accordo: string;
  titoloLato: string;
  norma: string;
  argomenti: Argomento[];
  durataTitolo: string;
  durataRighe: string[];
  durataSel: number;
  monteOre: string;
  periodo: string;
  ateco: string;
  organizzatore: string;
  sede: string;
  tutor: string;
  docente: string;
  datore: string;
  luogo: string;
  righe: Riga[];
  blocchi: Blocco[];
  esito: Esito;
  esitoNomi: string;
  /** 1 = una sola seduta (Base), 2 = Specifico su due sedute. */
  nSedute: 1 | 2;
  /** Assenti di ogni seduta, un nome per riga (foglio assenti in aggiunta). */
  assenti: [string, string];
};

export type CorsoDef = {
  kind: CorsoKind;
  scelta: string;
  dettaglio: string;
  /** Riga breve nella scelta del corso, alla creazione della sessione. */
  breve: string;
  /** Come il registro chiama chi frequenta. */
  partecipanti: string;
  etichetta: string;
  sottotitolo: string;
  titoloLato: string;
  norma: string;
  ore: number;
  argomenti: readonly string[];
  durataRighe: readonly string[];
  durataSel: number;
  monteOre: string | null;
  tutor: boolean;
  dataFirma: boolean;
};

const TITOLO_CORSO = "CORSO DI FORMAZIONE IN MATERIA DI SALUTE E SICUREZZA SUL LAVORO";
const ACCORDO = "(Accordo “Stato-Regioni” del 17/04/2025)";

export const CORSI: Record<CorsoKind, CorsoDef> = {
  base: {
    kind: "base",
    scelta: "Corso base",
    breve: "Una sola sessione · 4 ore",
    partecipanti: "alunni",
    dettaglio: "Formazione generale dei lavoratori · 4 ore",
    etichetta: "base",
    sottotitolo: "Formazione Generale di Base Lavoratori",
    titoloLato: "Formazione Generale",
    norma:
      "Con riferimento alla lettera a) del comma 1 dell’articolo 37 del D.Lgs. n. 81/08, la durata del modulo generale non deve essere inferiore alle 4 ore, e deve essere dedicata alla presentazione dei concetti generali in tema di prevenzione e sicurezza sul lavoro.",
    ore: 4,
    argomenti: [
      "concetti di rischio,",
      "danno,",
      "prevenzione,",
      "protezione,",
      "organizzazione della prevenzione aziendale e il sistema di partecipazione dei lavoratori e dei loro rappresentanti previsto dal D. Lgs. 81 del 2008,",
      "diritti, doveri e sanzioni per i vari soggetti aziendali,",
      "organi di vigilanza, controllo e assistenza.",
    ],
    durataRighe: ["4 ore per tutti i settori."],
    durataSel: -1,
    monteOre: null,
    tutor: false,
    dataFirma: false,
  },
  specifico: {
    kind: "specifico",
    scelta: "Corso specifico",
    breve: "Due sedute (due sessioni) · 8 ore",
    partecipanti: "alunni",
    dettaglio: "Formazione specifica dei lavoratori · 8 ore, rischio medio",
    etichetta: "SPECIFICO",
    sottotitolo: "Formazione Specifica per i Lavoratori",
    titoloLato: "Formazione Specifica",
    norma:
      "Con riferimento alla lettera b) del comma 1 e al comma 3 dell’articolo 37 del D.Lgs. n. 81/08, la formazione deve avvenire nelle occasioni di cui alle lettere a), b) e c) del comma 4 del medesimo articolo, ed avere durata minima di 4, 8 o 12 ore, in funzione dei rischi riferiti alle mansioni e ai possibili danni e alle conseguenti misure e procedure di prevenzione e protezione caratteristici del settore o comparto di appartenenza dell’azienda. Tali aspetti e i rischi specifici di cui ai Titoli del D.Lgs. n. 81/08 successivi al I costituiscono oggetto della formazione. Infine, tale formazione è soggetta alle ripetizioni periodiche previste al comma 6 dell’articolo 37 del D.Lgs. n. 81/08, con riferimento ai rischi individuati ai sensi dell’articolo 28.",
    ore: 8,
    argomenti: [
      "Rischi infortuni,", "Meccanici generali,", "Elettrici generali,", "Macchine,", "Attrezzature,",
      "Cadute dall’alto,", "Rischi da esplosione,", "Rischi chimici,", "Nebbie - Oli - Fumi - Vapori - Polveri,",
      "Etichettatura,", "Rischi cancerogeni e mutageni,", "Rischi biologici,", "Rischi fisici,", "Rumore,",
      "Vibrazione,", "Radiazioni e campi elettromagnetici,", "Microclima e illuminazione,", "Videoterminali,",
      "DPI e Organizzazione del lavoro,", "Ambienti di lavoro,",
      "rischi da fattori psicosociali e stress lavoro-correlato,", "Movimentazione manuale carichi,",
      "Movimentazione merci (apparecchi di sollevamento, mezzi trasporto),", "Segnaletica,", "Emergenze,",
      "Le procedure di sicurezza con riferimento al profilo di rischio specifico,", "Procedure esodo e incendi,",
      "Procedure organizzative per il primo soccorso,", "Incidenti e infortuni mancati,",
      "Formazione informazione ed addestramento", "Altri Rischi specifici dell'attività lavorativa in Aselli",
      "Uso scale a libro mansione CS", "Mansione Docente, AA, AT in Aselli", "Evacuazione dell'Istituto",
      "Rischi specifici Istituto", "DVR Aziendale", "modifiche normative;",
      "aggiornamenti tecnici sui rischi ai quali sono esposti i lavoratori;",
      "aggiornamenti su organizzazione e gestione della sicurezza in azienda;",
      "fonti di rischio e relative misure di prevenzione.",
    ],
    durataRighe: ["4 ore per settori a rischio BASSO.", "8 ore per settori a rischio MEDIO.", "12 ore per settori a rischio ALTO."],
    durataSel: 1,
    monteOre: "08",
    tutor: true,
    dataFirma: true,
  },
  evacuazione: {
    kind: "evacuazione",
    scelta: "Corso evacuazione",
    breve: "Una sola sessione · 2 ore",
    partecipanti: "partecipanti",
    dettaglio: "Formazione all’evacuazione · 2 ore",
    etichetta: "EVACUAZIONE",
    sottotitolo: "Formazione evacuazione Lavoratori",
    titoloLato: "Formazione Evacuazione",
    norma: "",
    ore: 2,
    argomenti: [
      "Segnale d’allarme dell’Istituto",
      "I due punti di raccolta dell’Istituto (giardino – cortile)",
      "Composizione della fila per l’evacuazione (aprifila e chiudifila, distanze ecc.)",
      "Comportamento di alunni nei vari casi, in fila, con alunni dispersi ecc.",
      "Comportamento degli alunni nei punti di raccolta",
      "Compiti del docente",
      "Compilazione del modulo di evacuazione",
      "Composizione del kit evacuazione di classe (schema a muro e busta per evacuazione)",
      "Una prova di evacuazione simulando un incendio con l’uscita seguendo le indicazioni dell’aula in cui si trova la classe",
      "Una prova di evacuazione simulando un sisma con l’uscita presso il secondo punto di raccolta",
      "Una prova di evacuazione dalla palestra che normalmente usa la classe",
    ],
    durataRighe: ["2 ore per tutti i settori."],
    durataSel: -1,
    monteOre: null,
    tutor: false,
    dataFirma: false,
  },
};

export const nFogli = (kind: CorsoKind) => Math.ceil(CORSI[kind].ore / BLOCCHI_PER_FOGLIO);

/** Stato di partenza del registro: tutto precompilato e modificabile prima di creare il PDF. */
/** classi: classe di ciascun nome (stesso ordine di nomi); null o uguale alla classe del corso = classe del corso. */
export function statoIniziale(p: {
  kind: CorsoKind;
  classe: string;
  codice: string;
  data: string;
  nomi: readonly string[];
  classi?: readonly (string | null)[] | undefined;
  /** Nomi (maiuscoli) presenti a una sola seduta: vengono segnati con *. */
  asterischi?: readonly string[] | undefined;
  nSedute?: 1 | 2 | undefined;
  assenti?: readonly [string, string] | undefined;
  /** Data di ogni seduta: riempie le ore di quella seduta (4 ore per seduta). Vuoto = ore senza data. */
  dateSedute?: readonly string[] | undefined;
}): DatiRegistro {
  const def = CORSI[p.kind];
  // Data e ore delle lezioni restano vuote: le scrive il formatore, se vuole.
  const blocchi: Blocco[] = Array.from({ length: def.ore }, (_, i) => ({ data: p.dateSedute?.[Math.floor(i / BLOCCHI_PER_FOGLIO)] ?? "", dalle: "", alle: "", lezioni: ["presenza"], argomenti: [], test: false }));
  const stella = new Set(p.asterischi ?? []);
  return {
    kind: p.kind,
    classe: p.classe.trim(),
    codice: p.codice,
    etichetta: def.etichetta,
    titoloCorso: TITOLO_CORSO,
    sottotitolo: def.sottotitolo,
    accordo: ACCORDO,
    titoloLato: def.titoloLato,
    norma: def.norma,
    argomenti: def.argomenti.map((testo, i) => ({ n: i + 1, testo, trattato: false })),
    durataTitolo: "Durata Minima:",
    durataRighe: [...def.durataRighe],
    durataSel: def.durataSel,
    monteOre: def.monteOre ?? "",
    periodo: p.data,
    ateco: "ATECO P 85 Istruzione / alternanza",
    organizzatore: "Liceo Scientifico Statale “Gaspare Aselli”",
    sede: "Sede del corso Via Palestro, 31/a - 26100 Cremona (CR)",
    tutor: "",
    docente: "Prof. Nichetti Gian Battista",
    datore: "D.S. Prof.ssa Maria Grazia Nolli",
    luogo: "Cremona",
    righe: p.nomi.slice(0, MAX_ALUNNI).map((n, i) => {
      const cl = p.classi?.[i]?.trim() ?? "";
      const norm = (x: string) => x.replace(/\s+/g, "").toUpperCase();
      const nome = n.trim().toUpperCase();
      return { nome, classe: cl && norm(cl) !== norm(p.classe) ? cl : null, ...(stella.has(nome) ? { asterisco: true } : {}) };
    }),
    blocchi,
    esito: "",
    esitoNomi: "",
    nSedute: p.nSedute ?? 1,
    assenti: [p.assenti?.[0] ?? "", p.assenti?.[1] ?? ""],
  };
}

/** Un argomento è trattato se è spuntato in almeno un'ora (spuntato in due ore = trattato due volte, nessun problema). */
export function sincronizzaArgomenti(argomenti: readonly Argomento[], blocchi: readonly Blocco[]): Argomento[] {
  return argomenti.map((a) => ({ ...a, trattato: blocchi.some((b) => b.argomenti.includes(a.n)) }));
}
