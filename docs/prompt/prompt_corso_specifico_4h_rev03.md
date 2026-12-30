<!--
Nome file:    prompt_corso_specifico_4h_rev03.md
Percorso:     docs/prompt/prompt_corso_specifico_4h_rev03.md
Revisione:    03 (definitiva)
Ultima mod.:  30/12/2026
Progetto:     SafeBoard (ingnichettigb/safe-boardroom)
Scopo:        Prompt per Lovable: controllo del "Corso specifico 4 ore" già caricato
Base:         commit cc61414
Sostituisce:  revisione 02
-->

# SafeBoard: controllo del "Corso specifico 4 ore"

Il codice è **già nel deposito** e lo script `docs/sql/corso_specifico_4h.sql` va eseguito prima del push. Non reimplementare: controlla. Correggi solo ciò che non corrisponde, dopo avermelo segnalato. Non modificare dati, contatori, sessioni (in particolare `26-27_PYJH7R`), email, Presenze e gradimento.

## Database (sola lettura)

1. I 5 vincoli sul tipo di corso includono `specifico_4h`.
2. `FSLP04` e `FSLPI04` sono sotto `specifico_4h`; `FSLP08` e `FSLP12` sotto `specifico`.
3. `course_test_keys` ha 35 risposte per `specifico_4h`, uguali a quelle di `specifico`.
4. `course_extra_topics` e `course_topic_texts`: stesso numero di righe per i due corsi. Zero è un esito valido.
5. `set_test_timer` usa `COALESCE(s.course_kind, 'base')`.
6. Se i tipi generati da Lovable vanno rigenerati, fallo senza toccare lo schema.

## Comportamento

7. In Home 8 schede, "Corso specifico 4 ore" subito dopo "Corso specifico", colore `#f97316`.
8. Registro: 1 seduta, 04/04, argomenti e norma dello Specifico. Durata preselezionata BASSO con `FSLP04`, MEDIO con `FSLPI04`. La scelta a mano non viene memorizzata: è voluto.
9. Attestato (`specifico` e `specifico_4h`): dopo il codice ATECO e prima di "data superamento del test finale" compare "– Rischio basso" (`FSLP04`), "– Rischio medio" (`FSLPI04`, `FSLP08`) o "– Rischio alto" (`FSLP12`). Controlla in anteprima di stampa che la riga stia in ordine e che non nasca una pagina in più.
10. Regia Test: il menu parte dal test del corso della sessione; scegliendone un altro chiede conferma; annullando non cambia nulla.
11. Gestione domande: il nuovo corso mostra 35 domande con le risposte esatte; modificarle non cambia lo Specifico.
12. La stampa del test in bianco resta limitata a 30 domande: è voluto.

## Chiusura

13. Esegui test e compilazione.
14. Riporta per ogni punto da 1 a 13: OK, ERRORE o NON CONTROLLATO. Non dichiarare OK ciò che non hai controllato.
