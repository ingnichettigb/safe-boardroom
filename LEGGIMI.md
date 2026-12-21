# Salva sessione in JSON (versione 2, con i dati per l'attestato)

Costruito sul tuo ZIP nuovo (uguale a GitHub, commit `a6ad888`). **Nessuna modifica al database.**
`ESEMPIO_sessione.json` mostra com'è fatto il file (dati inventati).

## Cosa cambia
Il pulsante **Salva sessione** della home scarica un `.json` invece del riepilogo `.html`.
Nome come prima (`CODICE_Titolo_AAMMGGhh`) con estensione `.json`.

| File | Novità |
| --- | --- |
| `src/lib/session-json.ts` | **Nuovo.** Costruisce, abbina all'anagrafica e scarica il JSON |
| `src/routes/index.tsx` | **Sostituisce l'esistente.** Solo la funzione `save` e un import |
| `src/test/session-json.test.ts` | **Nuovo.** 21 test |

Il vecchio riepilogo HTML resta in `src/lib/session-export.ts`, non più collegato.

## Cosa contiene il file
- `session`: codice, titolo, **classe**, codice corso, anno scolastico, tipo di corso e seduta, data, impostazioni
- `posts`: tutti i post-it di ogni stato, con numero di pubblicazione, firma e autore reale
- `attendance.seats`: per ogni presente banco, nome e classe scritti, nota, ora di arrivo, e **`registry`**:
  la scheda dell'anagrafica con **cognome, nome, classe, codice fiscale, data e luogo di nascita, sesso, scuola, anno**
- `registry`: riepilogo (quanti presenti abbinati e quanti no)

### Come si abbina un presente all'anagrafica
Con le stesse regole del Registro: nome e cognome in qualsiasi ordine, senza accenti né maiuscole; la classe è quella
scritta dall'alunno (se manca, quella del corso), senza distinguere gli spazi («3C LI» = «3CLI»).
Ogni presente ha uno stato in `registry.status`:

| Stato | Significato |
| --- | --- |
| `matched` | Trovato: i dati dell'attestato sono nel file |
| `not_found` | Non in anagrafica (o nome scritto in modo troppo diverso): nessun dato personale |
| `class_mismatch` | Nome trovato ma in un'altra classe (`found_in_classes` dice quale): nessun dato personale, da controllare |
| `ambiguous` | Due alunni uguali nella stessa classe: nessun dato personale |

Nel dubbio il file **non attacca** dati personali: meglio una riga da completare che un codice fiscale sbagliato su un attestato.
Limite noto (è anche del Registro): un apostrofo scritto «attaccato» («Dangelo» per «D'Angelo») non si abbina.

### Cosa NON contiene
Gli alunni **assenti** e quelli delle altre classi (un test lo verifica), i token dei telefoni, il proprietario,
lo stato interno di carosello e timer, l'audio.

## Attenzione: privacy
Il file contiene **dati personali di minori** (nomi, codici fiscali, nascite) e finisce nei Download del PC della scuola.
Spostalo subito sulla tua chiavetta e cancellalo dal PC. Il file dice di suo `contains_personal_data: true`;
dopo il salvataggio compare un avviso di 10 secondi.

## Verificato / non verificato
Verificato: tipi senza errori, 107 test passano (86 esistenti + 21 nuovi), build di produzione, e un file di esempio
generato con dati inventati.
**Non verificato:** il download vero nel browser e le sei letture dal database (anche `students`, `post_authors`,
`attendance_seats`): prova «Salva sessione» su una sessione di prova con l'anagrafica caricata. Se una lettura fallisce,
il salvataggio si ferma con «Salvataggio non riuscito» invece di produrre un file incompleto.
Se la sessione non ha l'anno scolastico, l'anagrafica non viene letta e tutti i presenti risultano `not_found`.
Un test (`speech-button`) non parte nel mio ambiente per una dipendenza mancante, come sul tuo codice originale.
