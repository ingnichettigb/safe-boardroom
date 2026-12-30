/**
 * File:        corso.ts
 * Percorso:    src/features/specifico_4h/corso.ts
 * Revisione:   01
 * Ultima mod.: 30/12/2026
 * Progetto:    SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:       Corso specifico 4 ore: dati del registro. Argomenti e norma si assegnano in registro/corsi.ts.
 * Modifica:    Prima emissione.
 */
import type { CorsoDef } from "@/features/registro/corsi";

export const SPECIFICO_4H: CorsoDef = {
  kind: "specifico_4h",
  scelta: "Corso specifico 4 ore",
  sedute: 1,
  breve: "Una sola sessione · 4 ore",
  partecipanti: "alunni",
  dettaglio: "Formazione specifica dei lavoratori · 4 ore",
  etichetta: "SPECIFICO",
  sottotitolo: "Formazione Specifica per i Lavoratori",
  titoloLato: "Formazione Specifica",
  norma: "",
  ore: 4,
  argomenti: [],
  durataRighe: [
    "4 ore per settori a rischio BASSO.",
    "8 ore per settori a rischio MEDIO.",
    "12 ore per settori a rischio ALTO.",
  ],
  // Ripiego senza sigla riconosciuta (MEDIO): vedi durataDaSigla in rischio.ts.
  durataSel: 1,
  monteOre: "04",
  tutor: true,
  dataFirma: true,
};
