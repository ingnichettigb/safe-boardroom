/**
 * File:        corso.ts
 * Percorso:    src/features/aggiornamento_preposti/corso.ts
 * Ultima mod.: 25/12/2026
 * Scopo:       Corso Aggiornamento preposti (FLAP06): dati del registro e argomenti propri, indipendenti dal corso Preposti.
 */
import type { CorsoDef } from "@/features/registro/corsi";

export const AGGIORNAMENTO_PREPOSTI: CorsoDef = {
  kind: "aggiornamento_preposti",
  scelta: "Aggiornamento preposti",
  sedute: 2,
  breve: "Due sedute (due sessioni) · 6 ore",
  partecipanti: "partecipanti",
  dettaglio: "Aggiornamento biennale dei preposti · 6 ore",
  etichetta: "PREPOSTO",
  sottotitolo: "Aggiornamento per i Preposti",
  titoloLato: "Aggiornamento Preposto",
  norma:
    "Con riferimento ai commi 7 e 7-ter dell’articolo 37 del D.Lgs. n. 81/08 e all’Accordo Stato-Regioni Rep. atti n. 59/CSR del 17 aprile 2025, il preposto è soggetto ad aggiornamento con cadenza almeno biennale, di durata minima di 6 ore, e comunque ogni qualvolta sia reso necessario dall’evoluzione dei rischi o dall’insorgenza di nuovi rischi.",
  ore: 6,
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
  durataRighe: ["6 ore (durata minima), con cadenza biennale."],
  durataSel: -1,
  monteOre: "06",
  tutor: true,
  dataFirma: true,
};
