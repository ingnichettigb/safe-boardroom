/* ==========================================================================
 * Titolo:         corsi.ts
 * Revisione:      06
 * Data revisione: 30/12/2026
 * Percorso:       src/features/registro/corsi.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Registro: tipi e dati di partenza dei corsi.
 * Modifiche:      30/12/2026 - Corso specifico 4 ore (specifico_4h).
 *                 28/12/2026 - Corso Integrazione per cambio sede o mansione (FAI004).
 *                 Corso base: aggiunto l'argomento «pericolo» dopo «danno».
 *                 03: riquadro «Aggiunti» nel foglio assenti.
 *                 04: nota «Tutti hanno superato il test» spuntata in partenza.
 * ========================================================================== */
import { AGGIORNAMENTO_PREPOSTI } from "@/features/aggiornamento_preposti/corso";
import { SPECIFICO_4H } from "@/features/specifico_4h/corso";
import { durataDaSigla } from "@/features/specifico_4h/rischio";
import { INTEGRAZIONE } from "@/features/integrazione/corso";

export const MAX_ALUNNI = 35;
export const BLOCCHI_PER_FOGLIO = 4;

export type CorsoKind = "base" | "specifico" | "specifico_4h" | "evacuazione" | "preposti" | "aggiornamento_specifico" | "aggiornamento_preposti" | "integrazione";
export type Lezione = "presenza" | "video" | "gruppo" | "pratica";

export const LEZIONI: readonly { id: Lezione; label: string }[] = [
  { id: "presenza", label: "Lezione Presenza" },
  { id: "video", label: "Video conferenza sincrona" },
  { id: "gruppo", label: "Esercitazione di Gruppo" },
  { id: "pratica", label: "Eserc. Pratica" },
];

export type Argomento = { n: number; testo: string; trattato: boolean; extraId?: string };
export type ArgomentoExtra = { id: string; text: string };
export type Blocco = { data: string; dalle: string; alle: string; lezioni: Lezione[]; argomenti: number[]; test: boolean; seduta?: number };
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
  /** Immagine di intestazione da "Dati scuola". */
  intestazione?: string;
  luogo: string;
  righe: Riga[];
  blocchi: Blocco[];
  /** Ore di ogni seduta: un foglio per seduta. */
  oreSedute: number[];
  esito: Esito;
  esitoNomi: string;
  /** Numero di sedute del corso. */
  nSedute: number;
  /** Assenti di ogni seduta, un nome per riga (foglio assenti in aggiunta). */
  assenti: string[];
  /** Alunni aggiunti oltre gli iscritti, una riga ciascuno (riquadro del foglio assenti). */
  aggiunti?: string[];
};

export type CorsoDef = {
  kind: CorsoKind;
  scelta: string;
  dettaglio: string;
  /** Riga breve nella scelta del corso, alla creazione della sessione. */
  breve: string;
  /** Come il registro chiama chi frequenta. */
  partecipanti: string;
  /** Numero di sedute: ognuna è una sessione con la sua mappa aula e le sue presenze. */
  sedute: 1 | 2 | 3;
  etichetta: string;
  sottotitolo: string;
  /** Terza riga del titolo, se diversa da quella comune. */
  accordo?: string;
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
    sedute: 1,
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
      "pericolo,",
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
    sedute: 2,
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
  specifico_4h: SPECIFICO_4H,
  evacuazione: {
    kind: "evacuazione",
    scelta: "Corso evacuazione",
    sedute: 1,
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
  preposti: {
    kind: "preposti",
    scelta: "Corso preposti",
    sedute: 3,
    breve: "Tre sedute (tre sessioni) · 12 ore",
    partecipanti: "partecipanti",
    dettaglio: "Formazione particolare per i preposti · 12 ore",
    etichetta: "PREPOSTO",
    sottotitolo: "Formazione Specifica per i Preposti",
    titoloLato: "Formazione Preposto",
    norma:
      "La formazione del preposto, così come definito dall’articolo 2, comma 1, lettera e), del D.Lgs. n. 81/08, deve comprendere quella per i lavoratori, così come prevista ai punti precedenti, e deve essere integrata da una formazione particolare, in relazione ai compiti da lui esercitati in materia di salute e sicurezza sul lavoro. La durata minima del modulo per preposti è di 12 ore. (Accordo Stato-Regioni Rep. atti n. 59/CSR del 17 aprile 2025, punto 5: formazione particolare aggiuntiva per il preposto.)",
    ore: 12,
    argomenti: [
      "Individuazione del preposto",
      "Preposto di fatto ed effettività del ruolo",
      "Compiti e obblighi del preposto",
      "Relazioni tra i vari soggetti interni ed esterni del sistema di prevenzione",
      "Modalità di esercizio della funzione di controllo dell’osservanza da parte dei lavoratori di cui all’art. 19 del D.Lgs. n. 81/08",
      "Modalità di comunicazione e relazione con i soggetti della prevenzione aziendale",
      "Misure tecniche, organizzative e procedurali di prevenzione e protezione adottate a seguito della valutazione dei rischi dell’azienda, con particolare riferimento al contesto in cui il preposto opera",
      "Obblighi connessi ai contratti di appalto, d’opera e di somministrazione",
      "Gestione del rischio interferenziale e il DUVRI",
      "Modalità per sovraintendere e vigilare sulle attività lavorative per garantire l’attuazione delle direttive ricevute",
      "L’importanza di individuare e segnalare incidenti e infortuni mancati",
      "Tecniche e strumenti di comunicazione e sensibilizzazione dei lavoratori, in particolare neoassunti e somministrati",
      "Mansione Docente, AA, AT",
      "Evacuazione dell’Istituto",
      "Rischi specifici Istituto",
      "Valutazioni dei rischi specifici nei laboratori: scientifici, fisica e palestra",
      "Lavoro di gruppo omogeneo per settore: analisi e revisione del Regolamento di settore",
      "Progettazione dell’attività pratica e procedure di sicurezza",
      "Valutazione dei Rischi e Prevenzione dell’attività pratica presa in esame",
      "Piano di miglioramento e gestione emergenze",
      "Novità normative",
    ],
    durataRighe: ["12 ore (durata minima del modulo per preposti)."],
    durataSel: -1,
    monteOre: "12",
    tutor: true,
    dataFirma: true,
  },
  aggiornamento_preposti: AGGIORNAMENTO_PREPOSTI,
  integrazione: INTEGRAZIONE,
  aggiornamento_specifico: {
    kind: "aggiornamento_specifico",
    scelta: "Aggiornamento specifico",
    sedute: 2,
    breve: "Due sedute (due sessioni) · 6 ore",
    partecipanti: "alunni",
    dettaglio: "Aggiornamento della formazione dei lavoratori · 6 ore",
    etichetta: "SPECIFICO",
    sottotitolo: "Formazione Specifica e Aggiornamento per i Lavoratori",
    titoloLato: "Formazione Specifica",
    norma:
      "Con riferimento al comma 6 dell’articolo 37 del D.Lgs. n. 81/08 e all’Accordo Stato-Regioni del 17 aprile 2025, la formazione dei lavoratori è soggetta ad aggiornamento periodico di durata minima di 6 ore ogni 5 anni, per tutti i livelli di rischio, con riferimento ai rischi individuati ai sensi dell’articolo 28.",
    ore: 6,
    argomenti: [],
    durataRighe: ["6 ore ogni 5 anni, per tutti i livelli di rischio."],
    durataSel: -1,
    monteOre: "06",
    tutor: true,
    dataFirma: true,
  },
};

// Stessi 40 argomenti del corso Specifico.
CORSI.aggiornamento_specifico.argomenti = CORSI.specifico.argomenti;
// Qui e non nel file del corso, per evitare un import circolare.
CORSI.specifico_4h.argomenti = CORSI.specifico.argomenti;
CORSI.specifico_4h.norma = CORSI.specifico.norma;

/** Vero finché non si è nell'ultima seduta di un corso a più sedute. */
export function primaDellUltimaSeduta(s: { course_kind?: string | null; sitting?: number | null }): boolean {
  const def = CORSI[s.course_kind as CorsoKind] as CorsoDef | undefined;
  return !!def && (s.sitting ?? 1) < def.sedute;
}

export const nFogli = (kind: CorsoKind) => Math.ceil(CORSI[kind].ore / BLOCCHI_PER_FOGLIO);

const minuti = (ora: string) => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(ora);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const orologio = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Divide un orario "HH:MM-HH:MM" in ore da 60 minuti; vuoto se manca, è incompleto o supera le 4 ore. */
export function oreDaIntervallo(intervallo: string): { dalle: string; alle: string }[] {
  const [a = "", b = ""] = intervallo.split("-");
  const inizio = minuti(a);
  const fine = minuti(b);
  if (inizio === null || fine === null || fine <= inizio || fine - inizio > BLOCCHI_PER_FOGLIO * 60) return [];
  return Array.from({ length: Math.ceil((fine - inizio) / 60) }, (_, k) => ({
    dalle: orologio(inizio + k * 60),
    alle: orologio(Math.min(inizio + k * 60 + 60, fine)),
  }));
}
/** Scritto ma inutilizzabile (lasciarlo vuoto è permesso). */
export const orarioNonValido = (intervallo: string) => intervallo !== "" && oreDaIntervallo(intervallo).length === 0;

/** Corsi di aggiornamento da 6 ore in 2 sedute: le ore seguono gli orari ufficiali. */
const isAggiornamento = (kind: CorsoKind) => kind === "aggiornamento_specifico" || kind === "aggiornamento_preposti";

/** Ore di ogni seduta. Aggiornamenti: dagli orari ufficiali se sono ore intere che sommano 6, altrimenti 3 + 3. */
export function oreSedute(kind: CorsoKind, orari: readonly string[] = []): number[] {
  const { ore, sedute } = CORSI[kind];
  if (!isAggiornamento(kind))
    return Array.from({ length: sedute }, (_, g) => Math.min(BLOCCHI_PER_FOGLIO, ore - g * BLOCCHI_PER_FOGLIO));
  const durate = [0, 1].map((g) => {
    const slot = oreDaIntervallo(orari[g] ?? "");
    const intere = slot.every((x) => (minuti(x.alle) ?? 0) - (minuti(x.dalle) ?? 0) === 60);
    return intere ? slot.length : 0;
  });
  const valide = durate.every((d) => d > 0) && durate[0]! + durate[1]! === ore;
  return valide ? durate : [3, 3];
}

/** Stato di partenza del registro: tutto precompilato e modificabile prima di creare il PDF. */
/** classi: classe di ciascun nome (stesso ordine di nomi); null o uguale alla classe del corso = classe del corso. */
export function statoIniziale(p: {
  kind: CorsoKind;
  classe: string;
  codice: string;
  data: string;
  argomentiExtra?: readonly ArgomentoExtra[];
  nomi: readonly string[];
  classi?: readonly (string | null)[] | undefined;
  /** Nomi (maiuscoli) presenti a una sola seduta: vengono segnati con *. */
  asterischi?: readonly string[] | undefined;
  nSedute?: number | undefined;
  assenti?: readonly string[] | undefined;
  /** Data di ogni seduta: riempie le ore di quella seduta (ore secondo la ripartizione). Vuoto = ore senza data. */
  dateSedute?: readonly string[] | undefined;
  /** Orario ufficiale di ogni seduta ("HH:MM-HH:MM"). */
  orariSedute?: readonly string[] | undefined;
}): DatiRegistro {
  const def = CORSI[p.kind];
  // Le ore vengono dagli orari ufficiali, se salvati; il resto lo scrive il formatore.
  const ore = (p.orariSedute ?? []).map(oreDaIntervallo);
  const perSeduta = oreSedute(p.kind, p.orariSedute);
  const blocchi: Blocco[] = perSeduta.flatMap((n, seduta) =>
    Array.from({ length: n }, (_, k) => {
      // Gli orari si usano solo se coincidono con le ore assegnate alla seduta (Aggiornamento).
      const slot = !isAggiornamento(p.kind) || ore[seduta]?.length === n ? ore[seduta]?.[k] : undefined;
      return { data: p.dateSedute?.[seduta] ?? "", dalle: slot?.dalle ?? "", alle: slot?.alle ?? "", lezioni: ["presenza" as const], argomenti: [], test: false, seduta };
    }),
  );
  const stella = new Set(p.asterischi ?? []);
  return {
    kind: p.kind,
    classe: p.classe.trim(),
    codice: p.codice,
    etichetta: def.etichetta,
    titoloCorso: TITOLO_CORSO,
    sottotitolo: def.sottotitolo,
    accordo: def.accordo ?? ACCORDO,
    titoloLato: def.titoloLato,
    norma: def.norma,
    argomenti: [
      ...def.argomenti.map((testo, i) => ({ n: i + 1, testo, trattato: false })),
      ...(p.argomentiExtra ?? []).map((e, i) => ({ n: def.argomenti.length + i + 1, testo: e.text, trattato: false, extraId: e.id })),
    ],
    durataTitolo: "Durata Minima:",
    durataRighe: [...def.durataRighe],
    durataSel: durataDaSigla(p.kind, p.codice, def.durataSel),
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
    oreSedute: perSeduta,
    // Caso normale: la spunta si toglie a mano quando serve.
    esito: "tutti",
    esitoNomi: "",
    nSedute: p.nSedute ?? 1,
    assenti: Array.from({ length: p.nSedute ?? 1 }, (_, i) => p.assenti?.[i] ?? ""),
  };
}

/** Un argomento è trattato se è spuntato in almeno un'ora (spuntato in due ore = trattato due volte, nessun problema). */
export function sincronizzaArgomenti(argomenti: readonly Argomento[], blocchi: readonly Blocco[]): Argomento[] {
  return argomenti.map((a) => ({ ...a, trattato: blocchi.some((b) => b.argomenti.includes(a.n)) }));
}

/** Rimuove solo le aggiunte e riallinea le spunte senza cambiarne il significato. */
export function rimuoviArgomentoExtra(d: DatiRegistro, n: number): DatiRegistro {
  if (!d.argomenti.some((a) => a.n === n && a.extraId)) return d;
  const mappa = new Map<number, number>();
  const argomenti = d.argomenti.filter((a) => a.n !== n).map((a, i) => {
    mappa.set(a.n, i + 1);
    return { ...a, n: i + 1 };
  });
  const blocchi = d.blocchi.map((b) => ({ ...b, argomenti: b.argomenti.flatMap((x) => {
    const nuovo = mappa.get(x);
    return nuovo === undefined ? [] : [nuovo];
  }).sort((a, b) => a - b) }));
  return { ...d, blocchi, argomenti: sincronizzaArgomenti(argomenti, blocchi) };
}
