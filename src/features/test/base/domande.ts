/** Test del corso Base. Le risposte esatte NON sono qui: stanno nel database (docs/sql/test.sql).
 *  Le risposte sono identificate dalla posizione: se cambi ordine o numero, aggiorna la chiave. */
import type { Domanda } from "../tipi";

export const DOMANDE: Domanda[] = [
  { testo: "Qual è la definizione di rischio sul lavoro?", opzioni: ["La probabilità che si verifichi un evento dannoso durante un’attività lavorativa.", "Un problema che riguarda solo i lavoratori con mansioni pericolose."] },
  // DA CONFERMARE: le due risposte sbagliate sono proposte, non erano nel file
  { testo: "Tutti i locali ed i luoghi di lavoro devono", opzioni: ["essere controllati solo dopo un infortunio", "rispettare le norme di sicurezza previste dalla legge", "rispettare soltanto le abitudini interne"] },
  { testo: "Cos’è un danno in ambito lavorativo?", opzioni: ["La conseguenza negativa derivante da un rischio.", "Un evento che si verifica solo in ambienti industriali."] },
  { testo: "Quale tra questi è un esempio di danno sul lavoro?", opzioni: ["Un miglioramento della qualità.", "Una malattia respiratoria causata dall'inalazione di sostanze nocive."] },
  { testo: "Qual è lo scopo della prevenzione sul lavoro?", opzioni: ["Rendere il lavoro più semplice per i dipendenti.", "Ridurre la probabilità che si verifichino incidenti e malattie professionali."] },
  { testo: "Quale tra questi è un esempio di misura preventiva?", opzioni: ["La formazione continua sulla sicurezza.", "L’uso di DPI."] },
  { testo: "Qual è la differenza tra prevenzione e protezione?", opzioni: ["La prevenzione riduce il rischio, mentre la protezione limita i danni.", "La protezione elimina il rischio completamente."] },
  { testo: "Quale tra questi è un dispositivo di protezione individuale (DPI)?", opzioni: ["Guanti protettivi per le mani.", "Scrivania ergonomica."] },
  { testo: "Chi è responsabile della prevenzione aziendale?", opzioni: ["Il datore di lavoro è il principale responsabile, ma tutti devono collaborare.", "Solo il responsabile dei lavoratori RLS."] },
  { testo: "Quale documento descrive le misure di prevenzione aziendale?", opzioni: ["Contratto di lavoro.", "Documento di Valutazione dei Rischi (DVR).", "Manuale di istruzioni dei macchinari."] },
  { testo: "Quale tra questi è un obbligo del medico competente?", opzioni: ["Effettuare controlli sanitari sui lavoratori.", "Evitare di segnalare problemi di salute."] },
  { testo: "Quale diritto ha il RLS? (Rappresentante dei Lavoratori per la Sicurezza)", opzioni: ["Decidere autonomamente le misure di sicurezza.", "Essere consultato sulle misure di sicurezza.", "Ignorare le norme di sicurezza."] },
  { testo: "Quale diritto ha un lavoratore in materia di sicurezza?", opzioni: ["Aggirare le norme di sicurezza che secondo lui non sono pertinenti.", "Ricevere formazione adeguata sui rischi."] },
  { testo: "Quale dovere ha un lavoratore in materia di sicurezza?", opzioni: ["Evitare di seguire le procedure di sicurezza che secondo lui non sono pertinenti.", "Non partecipare alla formazione sulla sicurezza.", "Utilizzare correttamente i dispositivi di protezione."] },
  // DA CONFERMARE: le due risposte sbagliate sono proposte, non erano nel file
  { testo: "Quali sono le conseguenze di un incidente sul lavoro?", opzioni: ["Aumento automatico dello stipendio.", "Infortuni e malattie sul lavoro.", "Nessuna conseguenza per i lavoratori."] },
  { testo: "Chi può essere sanzionato per violazioni delle norme di sicurezza?", opzioni: ["Datore di lavoro, dirigenti e preposti.", "Solo i preposti.", "Solo il datore di lavoro."] },
  { testo: "Quale ente si occupa della vigilanza sulla sicurezza sul lavoro?", opzioni: ["Agenzia delle Entrate.", "Ispettorato Nazionale del Lavoro."] },
  // DA CONFERMARE: le due risposte sbagliate sono proposte, non erano nel file
  { testo: "Quale ruolo ha l’INAIL nella sicurezza sul lavoro?", opzioni: ["Approva le ferie dei lavoratori.", "Fornisce assistenza e indennizzi per infortuni sul lavoro.", "Riscuote le imposte sui redditi."] },
  { testo: "Quale figura aziendale ha il compito di vigilare sulla sicurezza?", opzioni: ["Responsabile del Servizio di Prevenzione e Protezione (RSPP).", "Segretario amministrativo."] },
  { testo: "Quale tra questi è un obbligo del datore di lavoro?", opzioni: ["Effettuare i corsi di formazione sulla sicurezza al di fuori dell'orario di lavoro", "Fornire ai lavoratori dispositivi di protezione individuale.", "Nominare il Rappresentante dei Lavoratori per la Sicurezza (RLS)"] },
  { testo: "Quale conseguenza può avere la mancata applicazione delle norme di sicurezza?", opzioni: ["Aumento del rischio di infortuni sul lavoro.", "Aumento della produttività aziendale.", "Semplificazione delle norme di sicurezza"] },
  { testo: "Quale tra questi è un diritto del lavoratore?", opzioni: ["Ignorare le norme di sicurezza che non ritiene efficaci.", "Ricevere formazione sulla sicurezza."] },
  { testo: "Quale tra questi è un esempio di rischio ergonomico?", opzioni: ["Esposizione a sostanze chimiche.", "Postura scorretta durante il lavoro.", "Rumore eccessivo."] },
  { testo: "Quale tra questi è un esempio di rischio chimico?", opzioni: ["Esposizione a solventi tossici.", "Stress da lavoro."] },
  { testo: "Quale organo ha il compito di controllare l’applicazione delle norme di sicurezza?", opzioni: ["ASL e Ispettorato del Lavoro.", "Ministero della Finanze."] },
  { testo: "Quale tra questi è un esempio di rischio fisico?", opzioni: ["Esposizione a rumori forti.", "Mancanza di formazione.", "Stress da lavoro."] },
  { testo: "Quale tra questi è un esempio di rischio organizzativo?", opzioni: ["Carico di lavoro eccessivo.", "Utilizzo di macchinari senza protezioni."] },
  { testo: "Quale tra questi è un esempio di rischio meccanico?", opzioni: ["Esposizione a radiazioni.", "Uso di macchinari senza protezioni."] },
  { testo: "Quale tra questi è un esempio di rischio biologico?", opzioni: ["Contatto con muffe o batteri", "Esposizione a rumori forti.", "Postura scorretta."] },
  // DA CONFERMARE: le due risposte sbagliate sono proposte, non erano nel file
  { testo: "Quale tra questi è un esempio di rischio psicologico?", opzioni: ["Caduta di oggetti dall’alto.", "Contatto con sostanze corrosive.", "Stress da lavoro."] },
];
