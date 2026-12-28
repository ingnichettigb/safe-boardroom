/**
 * File:        corso.ts
 * Percorso:    src/features/integrazione/corso.ts
 * Ultima mod.: 28/12/2026
 * Scopo:       Corso Integrazione per cambio sede o mansione (FAI004): dati del registro e argomenti.
 */
import type { CorsoDef } from "@/features/registro/corsi";

export const INTEGRAZIONE: CorsoDef = {
  kind: "integrazione",
  scelta: "Integrazione cambio sede o mansione",
  sedute: 1,
  breve: "Una seduta · 4 ore",
  partecipanti: "partecipanti",
  dettaglio: "Integrazione per cambio sede o mansione · 4 ore",
  etichetta: "SPECIFICO",
  sottotitolo: "INTEGRAZIONE PER CAMBIO SEDE O MANSIONE",
  accordo: "FORMAZIONE SPECIFICA (come da Accordo “Stato-Regioni” del 17/04/2025 con verifica di apprendimento)",
  titoloLato: "Formazione Specifica",
  norma:
    "Con riferimento all’articolo 37, comma 4, lettera b), del D.Lgs. n. 81/08 e all’Accordo Stato-Regioni del 17 aprile 2025, la formazione è erogata in occasione del trasferimento o del cambiamento di mansioni, con riferimento ai rischi individuati ai sensi dell’articolo 28.",
  ore: 4,
  argomenti: [
    "Organizzazione della sicurezza nella nuova sede: figure e addetti",
    "Modalità di segnalazione di pericoli, infortuni e mancati infortuni",
    "Documento di Valutazione dei Rischi della sede e Regolamento d’Istituto",
    "Rischi specifici di aule, uffici, corridoi, scale e spazi esterni",
    "Rischi specifici dei laboratori e della palestra",
    "Rischi legati alla mansione: docenti, assistenti amministrativi e tecnici, collaboratori scolastici",
    "Videoterminali, movimentazione manuale dei carichi e postura",
    "Agenti chimici e prodotti per le pulizie: etichette e schede di sicurezza",
    "Rischio elettrico, cadute, scivolamenti e lavori su scale portatili",
    "Stress lavoro-correlato e organizzazione del lavoro",
    "Piano di emergenza ed evacuazione della sede: allarme, vie di esodo, punti di raccolta",
    "Primo soccorso e antincendio: addetti e procedure della sede",
  ],
  durataRighe: ["4 ore."],
  durataSel: -1,
  monteOre: "04",
  tutor: true,
  dataFirma: true,
};
