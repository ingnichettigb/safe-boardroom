/**
 * File:        domande.ts
 * Percorso:    src/features/test/base/domande.ts
 * Ultima mod.: 26/12/2026
 * Modifica:    Allungate 13 risposte esatte per le prove del formatore, senza cambiarne la posizione.
 * Scopo:       Test del corso Base. Le risposte esatte NON sono qui: stanno nel database (docs/sql/test.sql). Le risposte sono identificate dalla posizione: se cambi ordine o numero, aggiorna la chiave.
 */
import type { Domanda } from "../tipi";

export const DOMANDE: Domanda[] = [
  { testo: "Qual è la definizione di rischio sul lavoro?", opzioni: ["La probabilità che si verifichi un evento dannoso durante un’attività lavorativa.", "Un evento inevitabile che causa danni ma non mi riguarda perché sono in ufficio.", "Un problema che riguarda solo i lavoratori con mansioni pericolose."] },
  { testo: "Tutti i locali ed i luoghi di lavoro devono", opzioni: ["essere aperti solo di giorno", "rispettare le norme di sicurezza previste dalla legge", "essere arredati con gusto"] },
  { testo: "Cos’è un danno in ambito lavorativo?", opzioni: ["Un evento che si verifica solo in ambienti industriali.", "Un problema che riguarda solo la sicurezza informatica.", "La conseguenza negativa per la salute o l'integrità della persona derivante da un rischio."] },
  { testo: "Quale tra questi è un esempio di danno sul lavoro?", opzioni: ["Una malattia respiratoria causata dall'inalazione di sostanze nocive.", "Una diminuzione della produttività aziendale.", "Un miglioramento della qualità."] },
  { testo: "Qual è lo scopo della prevenzione sul lavoro?", opzioni: ["Eliminare rischio per il datore di lavoro", "Ridurre la probabilità che si verifichino incidenti e malattie professionali.", "Rendere il lavoro più semplice per i dipendenti."] },
  { testo: "Quale tra questi è un esempio di misura preventiva?", opzioni: ["L’uso di macchinari senza manutenzione.", "L’uso di DPI.", "La formazione continua dei lavoratori sulla sicurezza."] },
  { testo: "Qual è la differenza tra prevenzione e protezione?", opzioni: ["La prevenzione riduce la probabilità che il rischio si verifichi, mentre la protezione limita i danni alle persone.", "La protezione elimina il rischio completamente.", "La prevenzione riguarda solo i lavoratori, mentre la protezione riguarda solo i macchinari."] },
  { testo: "Quale tra questi è un dispositivo di protezione individuale (DPI)?", opzioni: ["Insonorizzazione del macchinario", "Guanti protettivi per le mani dell'operatore.", "Scrivania ergonomica."] },
  { testo: "Chi è responsabile della prevenzione aziendale?", opzioni: ["Solo il responsabile dei lavoratori RLS.", "Solo i lavoratori.", "Il datore di lavoro è il principale responsabile, ma tutti devono collaborare."] },
  { testo: "Quale documento descrive le misure di prevenzione aziendale?", opzioni: ["Documento di Valutazione dei Rischi (DVR).", "Manuale di istruzioni dei macchinari.", "Contratto di lavoro."] },
  { testo: "Quale tra questi è un obbligo del medico competente?", opzioni: ["Evitare di segnalare problemi di salute.", "Effettuare i controlli sanitari periodici sui lavoratori esposti a rischi.", "Ignorare le condizioni di salute dei lavoratori."] },
  { testo: "Quale diritto ha il RLS? (Rappresentante dei Lavoratori per la Sicurezza)", opzioni: ["Decidere autonomamente le misure di sicurezza.", "Ignorare le norme di sicurezza.", "Essere consultato preventivamente sulle misure di sicurezza adottate."] },
  { testo: "Quale diritto ha un lavoratore in materia di sicurezza?", opzioni: ["Ricevere informazione e formazione adeguata sui rischi presenti nel proprio lavoro.", "Aggirare le norme di sicurezza che secondo lui non sono pertinenti.", "Evitare di segnalare situazioni pericolose."] },
  { testo: "Quale dovere ha un lavoratore in materia di sicurezza?", opzioni: ["Evitare di seguire le procedure di sicurezza che secondo lui non sono pertinenti.", "Utilizzare correttamente i dispositivi di protezione messi a disposizione dal datore di lavoro.", "Non partecipare alla formazione sulla sicurezza."] },
  { testo: "Quali sono le conseguenze di un incidente sul lavoro?", opzioni: ["Nessuna conseguenza pratica.", "Maggiore libertà di movimento per i lavoratori.", "Infortuni e malattie sul lavoro, con danni alle persone coinvolte."] },
  { testo: "Chi può essere sanzionato per violazioni delle norme di sicurezza?", opzioni: ["Datore di lavoro, dirigenti e preposti.", "Solo il datore di lavoro.", "Solo i preposti."] },
  { testo: "Quale ente si occupa della vigilanza sulla sicurezza sul lavoro?", opzioni: ["Ministero della Finanze.", "Ispettorato Nazionale del Lavoro.", "Agenzia delle Entrate."] },
  { testo: "Quale ruolo ha l’INAIL nella sicurezza sul lavoro?", opzioni: ["Organizza eventi culturali.", "Gestisce le tasse aziendali.", "Fornisce assistenza e indennizzi per infortuni sul lavoro."] },
  { testo: "Quale figura aziendale ha il compito di vigilare sulla sicurezza?", opzioni: ["Responsabile del Servizio di Prevenzione e Protezione (RSPP).", "Direttore commerciale.", "Segretario amministrativo."] },
  { testo: "Quale tra questi è un obbligo del datore di lavoro?", opzioni: ["Nominare il Rappresentante dei Lavoratori per la Sicurezza (RLS)", "Fornire ai lavoratori i necessari e idonei dispositivi di protezione individuale, verificandone l'uso.", "Effettuare i corsi di formazione sulla sicurezza al di fuori dell'orario di lavoro"] },
  { testo: "Quale conseguenza può avere la mancata applicazione delle norme di sicurezza?", opzioni: ["Semplificazione delle norme di sicurezza", "Aumento della produttività aziendale.", "Aumento del rischio di infortuni sul lavoro."] },
  { testo: "Quale tra questi è un diritto del lavoratore?", opzioni: ["Ignorare le norme di sicurezza che non ritiene efficaci.", "Ricevere informazione e formazione adeguata in materia di sicurezza.", "Non segnalare situazioni di pericolo."] },
  { testo: "Quale tra questi è un esempio di rischio ergonomico?", opzioni: ["Postura scorretta durante il lavoro.", "Esposizione a sostanze chimiche.", "Rumore eccessivo."] },
  { testo: "Quale tra questi è un esempio di rischio chimico?", opzioni: ["Caduta da una scala.", "Stress da lavoro.", "Esposizione a solventi tossici."] },
  { testo: "Quale organo ha il compito di controllare l’applicazione delle norme di sicurezza?", opzioni: ["Ministero della Finanze.", "ASL e Ispettorato del Lavoro.", "Agenzia delle Entrate."] },
  { testo: "Quale tra questi è un esempio di rischio fisico?", opzioni: ["Esposizione a rumori forti.", "Mancanza di formazione.", "Stress da lavoro."] },
  { testo: "Quale tra questi è un esempio di rischio organizzativo?", opzioni: ["Esposizione a sostanze tossiche.", "Utilizzo di macchinari senza protezioni.", "Carico di lavoro eccessivo e turni mal organizzati."] },
  { testo: "Quale tra questi è un esempio di rischio meccanico?", opzioni: ["Esposizione a radiazioni.", "Uso di macchinari senza protezioni.", "Stress da lavoro."] },
  { testo: "Quale tra questi è un esempio di rischio biologico?", opzioni: ["Contatto con muffe o batteri", "Esposizione a rumori forti.", "Postura scorretta."] },
  { testo: "Quale tra questi è un esempio di rischio psicologico?", opzioni: ["Esposizione a sostanze chimiche.", "Caduta da una scala.", "Stress da lavoro dovuto a pressioni continue."] },
];
