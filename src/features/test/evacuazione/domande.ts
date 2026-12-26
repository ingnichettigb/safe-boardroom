/**
 * File:        domande.ts
 * Percorso:    src/features/test/evacuazione/domande.ts
 * Ultima mod.: 26/12/2026
 * Modifica:    Allungate 7 risposte esatte per le prove del formatore, senza cambiarne la posizione.
 * Scopo:       Test di Evacuazione. Le risposte esatte NON sono qui: stanno nel database. Le risposte sono identificate dalla posizione: se cambi ordine o numero, aggiorna la chiave.
 */
import type { Domanda } from "../tipi";

export const DOMANDE: Domanda[] = [
  { testo: "Qual è lo scopo primario della presentazione sull’evacuazione?", opzioni: ["Fornire linee guida e procedure per gestire le emergenze all'interno dell'ambiente scolastico.", "Delineare il programma di insegnamento per l'anno scolastico.", "Promuovere attività ricreative per gli studenti."] },
  { testo: "Qual è la prima azione fondamentale che i docenti in generale attivano in caso di emergenza?", opzioni: ["Urlare per avvertire tutti.", "Mantenere la calma e fungere da esempio per gli alunni.", "Verificare se nei bagni c'è qualcuno."] },
  { testo: "Quale oggetto specifico devono portare con sé i docenti durante un'evacuazione?", opzioni: ["Tutti i libri di testo della classe.", "La loro borsa personale con il pranzo.", "La busta per l'evacuazione, contenente la modulistica necessaria."] },
  { testo: "Cosa devono fare gli alunni una volta raggiunto il punto di raccolta prestabilito?", opzioni: ["Rispondere all'appello del docente e attendere ulteriori istruzioni.", "Iniziare a giocare a calcio.", "Tornare immediatamente dentro l'edificio."] },
  { testo: "Come viene trasmesso il segnale d'allarme per l'evacuazione secondo le istruzioni?", opzioni: ["Con una serie di fischi.", "Il suono intermittente della campanella (1 squillo al sec. per 2 min.) o comunicazione verbale.", "Accendendo le luci a intermittenza."] },
  { testo: "In caso di scossa sismica, quale comportamento è assolutamente da evitare in un primo momento?", opzioni: ["Mantenere la calma.", "Ripararsi sotto un banco robusto.", "Precipitarsi all'esterno senza attendere la fine della scossa."] },
  { testo: "Dove è consigliabile cercare riparo in un'aula durante un terremoto se non ci sono banchi disponibili?", opzioni: ["Vicino a pareti portanti, architravi, vani delle porte o angoli.", "Al centro della stanza, lontano da tutto.", "Vicino a grandi finestre."] },
  { testo: "Durante l'evacuazione successiva a un terremoto, quale mezzo non deve essere utilizzato in nessun caso?", opzioni: ["Le scale di emergenza.", "L'ascensore, in nessun caso.", "Le uscite di sicurezza."] },
  { testo: "Cosa è severamente vietato fare in caso di fuga di gas?", opzioni: ["Allontanarsi dall'area.", "Aprire tutte le finestre.", "Accendere o spegnere apparecchi elettrici, usare fiamme libere o produrre scintille."] },
  { testo: "In caso di emergenza dovuta a una nube tossica esterna, chi ha il compito di informare e gestire gli alunni?", opzioni: ["I docenti presenti in aula con la classe.", "Solo il personale ausiliario.", "I genitori tramite telefono."] },
  { testo: "Durante una tromba d'aria, cosa si deve assolutamente evitare di fare se ci si trova all'aperto?", opzioni: ["Cercare riparo in un fossato o una buca.", "Restare all'aperto in zone prive di riparo e di protezione.", "Allontanarsi da alberi isolati o strutture leggere."] },
  { testo: "In caso di tromba d'aria, dove è più opportuno cercare riparo se ci si trova in un'area con fossati o buche?", opzioni: ["Accanto a un grande albero.", "Sopra una collina.", "All'interno di essi, sdraiandosi a terra."] },
  { testo: "Se sei all'interno di un edificio durante una tromba d'aria, dove bisogna posizionarsi per maggiore sicurezza?", opzioni: ["Lontano da finestre, scaffalature o aree con possibili proiezioni di vetri/arredi.", "Proprio di fronte a una grande finestra.", "Sotto una libreria alta."] },
  { testo: "In caso di alluvione, a quale piano dell'edificio è consigliabile rimanere?", opzioni: ["Nei piani interrati o seminterrati.", "Ai piani alti dell'edificio, lontano dall'acqua.", "Al piano terra."] },
  { testo: "Dopo un'inondazione, cosa non bisogna fare con gli apparecchi elettrici bagnati?", opzioni: ["Lasciarli asciugare per giorni.", "Scollegarli dalla corrente elettrica.", "Rimetterli immediatamente in funzione."] },
  { testo: "In presenza di una minaccia armata all'interno dell'edificio, qual è l'azione corretta da intraprendere?", opzioni: ["Chiudere e bloccare saldamente le porte dell'aula o dell'ufficio.", "Lasciare tutte le porte aperte.", "Aprire le finestre per far entrare aria."] },
  { testo: "Quando è opportuno uscire da un luogo sicuro in caso di minaccia armata?", opzioni: ["Appena si smette di sentire rumori.", "Quando le forze dell'ordine dichiarano che la situazione è completamente sicura.", "Dopo un'attesa di soli cinque minuti."] },
  { testo: "In caso di caduta di aeromobile nelle vicinanze, cosa è assolutamente da non fare?", opzioni: ["Aspettare l'arrivo dei soccorsi.", "Allontanarsi dall'area dell'impatto.", "Avvicinarsi all'aeromobile o ai rottami."] },
  { testo: "In caso di esplosioni o crolli, qual è la prima reazione consigliata?", opzioni: ["Mantenere la calma e valutare la situazione prima di muoversi.", "Correre fuori senza pensare.", "Cercare immediatamente il proprio cellulare."] },
  { testo: "In situazioni di \"altre emergenze\" come sequestri o attentati, cosa non si deve diffondere?", opzioni: ["Notizie ufficiali comunicate dalle autorità.", "Pettegolezzi, informazioni non verificate o panico.", "Consigli per la sicurezza."] },
  { testo: "Come si deve agire di fronte a un pacco sospetto?", opzioni: ["Spostarlo in un luogo più isolato.", "Aprirlo per curiosità.", "Non toccarlo e allertare immediatamente il personale di sicurezza."] },
  { testo: "In caso di sommosse esterne, cosa è vietato fare dalle finestre dell'edificio?", opzioni: ["Chiudere le finestre per sicurezza.", "Esporsi, provocare con gesti o grida.", "Restare nascosti e osservare."] },
  { testo: "In caso di incendio, quale emozione devono assolutamente evitare gli studenti (e gli adulti)?", opzioni: ["Il panico incontrollato.", "La calma.", "L'indifferenza."] },
  { testo: "In caso di fumo denso durante un incendio, a quale altezza bisogna mantenersi per respirare aria più pulita?", opzioni: ["Su una sedia.", "In piedi, il più alto possibile.", "Vicino al pavimento, camminando chinati."] },
  { testo: "Una volta usciti da un edificio in fiamme, quale comportamento è da non adottare?", opzioni: ["Dirigersi al punto di incontro stabilito.", "Tornare indietro per recuperare oggetti personali.", "Avvisare i soccorritori della propria presenza."] },
  { testo: "Quando è consentito utilizzare gli estintori per spegnere un incendio?", opzioni: ["Soltanto se si è stati specificatamente addestrati al loro uso.", "Sempre, in ogni situazione.", "Mai, sono solo per i Vigili del Fuoco."] },
  { testo: "Cosa contiene tipicamente la \"busta per l'evacuazione\" che i docenti devono portare con sé?", opzioni: ["Il regolamento della palestra.", "Il diario di classe.", "Modulo di evacuazione e lista degli alunni presenti."] },
  { testo: "Nel \"Modulo di Evacuazione\", cosa si intende con \"ALLIEVI PRESENTI\"?", opzioni: ["Il numero di allievi assenti giustificati.", "Il numero degli allievi presenti all'appello prima dell'evento.", "Il totale di tutti gli allievi della scuola."] },
  { testo: "Chi è l'\"Apri-fila\" tra gli alunni durante l'evacuazione?", opzioni: ["L'alunno che precede la fila, il primo in ordine alfabetico tra i presenti.", "L'alunno più lento del gruppo.", "L'alunno che porta il cartellone."] },
  { testo: "Se un alunno si trova fuori classe al momento del segnale di evacuazione, quale azione è corretta intraprendere?", opzioni: ["Nascondersi in un bagno.", "Rientrare a casa autonomamente.", "Raggiungere il luogo sicuro e aggregarsi ad una classe se non trova la sua."] },
  { testo: "Durante il percorso verso il punto di raccolta, cosa devono ricordare di non fare gli alunni per garantire la sicurezza?", opzioni: ["Non camminare in ordine.", "Non parlare affatto.", "Non spingere, non gridare, non correre."] },
  { testo: "Chi è il responsabile di fare l'appello degli alunni una volta raggiunto il punto di raccolta?", opzioni: ["Il dirigente scolastico.", "Il docente responsabile della classe.", "Tutti gli alunni insieme."] },
  { testo: "Quali strumenti o mezzi di trasporto sono assolutamente vietati agli alunni durante un'evacuazione?", opzioni: ["Ascensori o telefoni cellulari per chiamate non di emergenza.", "Le scale.", "Le uscite di sicurezza."] },
  { testo: "Nel contesto di un piano di evacuazione, cosa rappresenta un \"punto di raccolta\"?", opzioni: ["Il parcheggio più vicino alla scuola.", "L'aula più grande dell'edificio.", "Un'area esterna sicura e predefinita dove tutti devono radunarsi dopo l'evacuazione."] },
  { testo: "Una volta riuniti al punto di raccolta, quale comportamento è assolutamente da evitare per gli alunni?", opzioni: ["Rispondere all'appello.", "Allontanarsi, sparpagliarsi o correre senza autorizzazione.", "Ascoltare le istruzioni."] },
];
