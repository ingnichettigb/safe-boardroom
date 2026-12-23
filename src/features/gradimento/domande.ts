/* ==========================================================================
 * Titolo:         domande.ts
 * Revisione:      03
 * Data revisione: 23/12/2026 21:44
 * Percorso:       src/features/gradimento/domande.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Testi di serie del questionario e regole pure.
 * Modifiche:      Diciture dei voti 1-3 e sottodomanda per ogni domanda (facoltative).
 *                 Precedente: Domande variabili tramite Foglio.
 * ========================================================================== */
export const SCALA = [
  { voto: 1, faccina: "🤯", testo: "No!" },
  { voto: 2, faccina: "😑", testo: "Così così" },
  { voto: 3, faccina: "👍", testo: "Abbastanza" },
  { voto: 4, faccina: "🤩", testo: "SI !" },
] as const;

const d = (titolo: string, testo: string, massimo = "SI !") => ({ titolo, testo, massimo });
export const DOMANDE = [
  d("Efficacia comunicativa dei docenti", "Il linguaggio dei docenti era chiaro?", "Tutto chiaro"),
  d(
    "Chiarezza espositiva dei docenti",
    "Hai capito bene quello che è stato spiegato?",
    "Tutto chiaro",
  ),
  d("Interazione e coinvolgimento", "C'è stato spazio per domande e discussioni?", "Coinvolgente!"),
  d(
    "Metodologia didattica",
    "La lezione è stata utile per memorizzare e capire le cose difficili?",
    "Tutto chiaro",
  ),
  d("Contenuti della didattica", "Il corso ha coperto tutto ciò che serviva sapere?"),
  d("Supporti e materiale didattico", "I materiali (slide, schemi, esempi) sono stati utili?"),
  d("Modalità di verifica", "Il test era un buon modo per capire se avevi imparato?"),
  d(
    "Logistica e servizi",
    "L'organizzazione di base (aula, pause, servizi) era funzionale?",
    "SI ! ADEGUATI",
  ),
  d("Organizzazione d'aula", "L'atmosfera in classe era adatta per imparare?"),
  d("Tecnologie utilizzate", "La tecnologia in aula ha funzionato bene?"),
  d("Assistenza e tutoraggio", "I tutor erano disponibili per aiutare?"),
  d(
    "Interesse per gli argomenti",
    "Hai seguito la lezione perché eri interessato, non solo per obbligo?",
    "SI ! SONO INTERESSATO",
  ),
  d(
    "Soddisfazione delle aspettative",
    "Il corso ha rispettato le tue idee iniziali su come sarebbe stato?",
  ),
  d(
    "Raggiungimento degli obiettivi",
    "Ora sei più preparato sugli argomenti di quanto lo fossi all'inizio?",
  ),
  d(
    "Trasferibilità nel lavoro",
    "Quello che hai imparato ti sarà utile davvero nel mondo del lavoro (lavoro, stage, ecc.)?",
  ),
] as const;

export const DOMANDA_FINALE =
  "Le tue domande hanno avuto risposta? o non hai avuto domande da fare?";
export const FINALI = [
  { valore: "si", testo: "Sì" },
  { valore: "no", testo: "No" },
  { valore: "nessuna", testo: "Non ho avuto domande" },
] as const;
export type Finale = (typeof FINALI)[number]["valore"];
export const MOTIVO_MAX = 500;

export const serveMotivo = (voto: number | null | undefined) => voto === 1 || voto === 2;

export type Foglio = {
  domande: readonly { titolo: string; testo: string; massimo: string; etichette?: string[]; perche?: string }[];
  finale: string;
  risposte: Record<Finale, string>;
};
export const DI_SERIE: Foglio = {
  domande: DOMANDE,
  finale: DOMANDA_FINALE,
  risposte: { si: FINALI[0].testo, no: FINALI[1].testo, nessuna: FINALI[2].testo },
};

export type Mancanza = { ancora: string; messaggio: string };
/** Tutto ciò che manca, nell'ordine in cui compare sullo schermo. */
export function mancanze(
  voti: readonly (number | null)[],
  motivi: Record<string, string>,
  finale: Finale | null,
  domande: Foglio["domande"] = DOMANDE,
): Mancanza[] {
  const out: Mancanza[] = [];
  domande.forEach((_, i) => {
    const n = i + 1;
    if (!voti[i]) out.push({ ancora: `d${n}`, messaggio: `Manca il voto alla domanda ${n}` });
    else if (serveMotivo(voti[i]) && !motivi[n]?.trim())
      out.push({ ancora: `d${n}`, messaggio: `Manca la motivazione alla domanda ${n}` });
  });
  if (!finale) out.push({ ancora: "finale", messaggio: "Manca la risposta all'ultima domanda" });
  return out;
}

export type Scheda = {
  id: string;
  answers: number[];
  reasons: Record<string, string>;
  questions_answer: string;
};

/** Ordine per identificativo casuale: la numerazione delle schede non rivela chi ha inviato per primo. */
export const ordinaSchede = <T extends { id: string }>(s: readonly T[]): T[] =>
  [...s].sort((a, b) => a.id.localeCompare(b.id));

export function riepilogo(schede: readonly Scheda[], foglio: Foglio = DI_SERIE) {
  const media = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
  return {
    compilate: schede.length,
    mediaGenerale: media(schede.flatMap((s) => s.answers)),
    domande: foglio.domande.map((q, i) => ({
      n: i + 1,
      titolo: q.titolo,
      media: media(schede.map((s) => s.answers[i]!)),
      motivi: ordinaSchede(schede)
        .map((s) => s.reasons[i + 1])
        .filter((m): m is string => !!m),
    })),
    finale: FINALI.map((f) => ({
      ...f,
      testo: foglio.risposte[f.valore],
      totale: schede.filter((s) => s.questions_answer === f.valore).length,
    })),
  };
}

export const formattaMedia = (m: number | null) =>
  m === null ? "–" : m.toFixed(2).replace(".", ",");

export function messaggioInvio(errore: string): string {
  const n = errore.split(":")[1]?.match(/\d+/)?.[0];
  if (errore.includes("MISSING_REASON")) return `Manca la motivazione alla domanda ${n}`;
  if (errore.includes("MISSING_ANSWER")) return `Manca il voto alla domanda ${n}`;
  if (errore.includes("REASON_TOO_LONG")) return `La motivazione alla domanda ${n} è troppo lunga`;
  if (errore.includes("MISSING_FINAL")) return "Manca la risposta all'ultima domanda";
  if (errore.includes("SURVEY_CLOSED")) return "Il formatore ha chiuso il gradimento.";
  if (errore.includes("NOT_SEATED"))
    return "Il tuo banco non risulta più registrato: ricarica la pagina.";
  if (errore.includes("ALREADY_SENT")) return "Hai già inviato la tua scheda.";
  return "Invio non riuscito: controlla la connessione e riprova. Le risposte sono ancora qui.";
}
