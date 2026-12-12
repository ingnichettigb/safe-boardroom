# Safe Boardroom

Crea una web app SaaS chiamata "SafeBoard" pensata per formatori in aula, con sincronizzazione in tempo reale tramite Supabase. L'app serve per raccogliere contributi anonimi dagli studenti tramite QR code e moderarli prima di proiettarli su un secondo schermo.

L'applicazione deve avere 3 viste distinte e sincronizzate in tempo reale tramite un codice sessione univoco (es. ABC123):

1. DASHBOARD / REGIA FORMATORE (Schermo 1 - Privato del docente, protetto da login semplice):
- Pulsante "Crea Nuova Sessione" che genera un codice stanza univoco (6 caratteri) e permette di inserire il titolo della lezione (opzionale).
- Pulsante "Apri Schermo Proiettore" che apre la Vista Proiettore in una nuova scheda del browser (così posso trascinarla sul secondo monitor/LIM).
- Layout diviso in due colonne principali:
  * Colonna Sinistra ("In Attesa di Approvazione"): mostra in tempo reale i post-it inviati dagli studenti. Ogni card ha i pulsanti: "Approva e Proietta" (verde), "Modifica" (per correggere al volo refusi o parole prima di pubblicare), e "Scarta" (rosso, elimina il messaggio).
  * Colonna Destra ("Pubblicati sul Proiettore"): mostra i post-it già approvati. Cliccando su un post-it qui, si attiva lo stato "In Evidenza" (Zoom) che lo ingrandisce a tutto schermo sul proiettore per discuterlo con la classe. Cliccando di nuovo, torna alla griglia normale.
- Un interruttore (toggle) per "Blocca nuovi invii" quando il tempo è scaduto.

2. VISTA PROIETTORE / LIM (Schermo 2 - Pubblico, URL: /projector/:sessionCode):
- Design pulito, ad alto contrasto, ideale per videoproiettori, senza barre di navigazione o pulsanti superflui.
- Stato Iniziale (quando non ci sono ancora post-it approvati): mostra al centro un QR Code grande e ben leggibile che punta all'URL /join/:sessionCode, accompagnato dal codice testuale grande e da un contatore discreto in basso con scritto "Messaggi ricevuti in regia: X".
- Stato Bacheca (appena viene approvato il primo post-it): il QR code si sposta e si ridimensiona in un angolo (in alto a destra) restando comunque scansionabile, mentre lo spazio principale si riempie con una griglia ordinata di post-it colorati (stile card moderne con bordo colorato).
- Stato Zoom / In Evidenza: se il formatore seleziona un post-it dalla regia, compare un overlay elegante a tutto schermo con Titolo, Sottotitolo e Descrizione ben leggibili anche dall'ultima fila dell'aula.

3. VISTA STUDENTE MOBILE (Smartphone, URL: /join/:sessionCode):
- Pagina leggerissima, mobile-first, zero login e zero registrazione.
- Form semplice e pulito con 3 campi obbligatori:
  1. "Titolo" (input testo, max 50 caratteri con contatore).
  2. "Sottotitolo" (input testo, max 80 caratteri con contatore).
  3. "Descrizione del problema" (textarea, limite massimo di 45 parole, con contatore parole in tempo reale tipo "24 / 45 parole" che diventa verde tra 25 e 45 parole).
- Selettore colore pastello per il proprio post-it (Giallo, Azzurro, Verde menta, Rosa chiaro).
- Pulsante grande "Invia in Anonimo". Dopo l'invio, mostra una schermata di conferma ("Inviato! Guarda lo schermo principale") con un pulsante "Invia un altro contributo" (attivo solo se la sessione non è bloccata).

Usa un design moderno, professionale ma accattivante (palette blu scuro/ardesia per la regia e colori vivaci ma leggibili per i post-it).

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://safe-boardroom.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c4325085-0d5a-4ee0-8af3-6850001e5b36).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
