<!-- File: LEGGIMI.md | Percorso: docs/sql/ | Ultima modifica: 2026-12-24 | Scopo: ordine di esecuzione degli script SQL -->

# Script SQL di SafeBoard

Questi script servono a ricostruire il database partendo da zero. Il database in uso li contiene già: **non vanno rieseguiti lì**.

Nessuno script contiene chiavi o segreti.

## Ordine di esecuzione su un database vuoto

### 1. Struttura di base (`drizzle/migrations/`)

Eseguire i file in ordine di nome:

| N. | File |
| --- | --- |
| 1 | `0000_safeboard_init.sql` |
| 2 | `0001_safeboard_policy_perf.sql` |
| 3 | `0002_session_timer.sql` |
| 4 | `0003_classroom_submission_controls.sql` |
| 5 | `0004_post_speech_cache.sql` |
| 6 | `0005_student_signature.sql` |
| 7 | `0006_session_trash_and_timer_duration.sql` |
| 8 | `0007_session_carousel.sql` |
| 9 | `0008_attendance_classroom_map.sql` |
| 10 | `0009_carousel_auto_time_rounds.sql` |
| 11 | `0010_sessions_class_name_course_code.sql` |
| 12 | `0011_students_registry_import.sql` |
| 13 | `0012_sessions_two_sitting_courses.sql` |
| 14 | `0012_trainer_add_seat.sql` (a mano: vedi nota) |
| 15 | `0013_post_real_author.sql` |
| 16 | `0014_attendance_uppercase_roster_check.sql` |
| 17 | `0015_trainer_add_seat_revoke_anon.sql` |

**Nota su `0012_trainer_add_seat.sql`.** Questo file non è nell'elenco automatico delle migrazioni
(`drizzle/migrations/meta/_journal.json`): una ricostruzione automatica lo salta, e i file 0014 e 0015
che dipendono da lui falliscono. Va quindi eseguito a mano, nella posizione indicata.

### 2. Moduli (`docs/sql/`)

| N. | File | Contenuto | Richiede |
| --- | --- | --- | --- |
| 1 | `test.sql` | test finale: `course_tests`, `course_test_keys`, `course_test_responses` | base |
| 2 | `corso_evacuazione.sql` | corso Evacuazione, tipi di corso ammessi | `test.sql` |
| 3 | `corso_preposti.sql` | corso Preposti a tre sedute | `corso_evacuazione.sql` |
| 4 | `gradimento.sql` | gradimento: `satisfaction_surveys`, `satisfaction_responses`, `satisfaction_authors` | base |
| 5 | `test_identita.sql` | dati anagrafici nel test: `test_identities`, `identify_test`, `accept_identity` | `test.sql` |
| 6 | `partecipanti.sql` | partecipanti previsti: `session_participants` | base |
| 7 | `partecipanti_assente.sql` | colonna `session_participants.absent` | `partecipanti.sql` |
| 8 | `date_previste.sql` | colonna `sessions.planned_dates` | base |
| 9 | `data_svolta.sql` | colonna `sessions.held_date` | base |
| 10 | `presenze_identita.sql` | `identify_presence` e scelta del banco aggiornata | `test_identita.sql` |
| 11 | `registro_argomenti.sql` | argomenti aggiuntivi privati del Registro: `course_extra_topics` | base |
| 12 | `codici_corso.sql` | sigle e numerazione: `course_types`, `course_editions` | `corso_preposti.sql` |
| 15 | `gradimento_gestione.sql` | domande del gradimento modificabili | `gradimento.sql`, `test_gestione.sql` |
| 16 | `presenze_stato.sql` | stato delle presenze e richieste di cambio banco: `seat_requests` | `presenze_identita.sql` |
| 17 | `registro_presenze.sql` | registro salvato per corso: `course_registers` | `presenze_stato.sql` |
| 18 | `identita_correzioni.sql` | scelta degli omonimi e correzioni del nome: `presence_links`, `name_corrections` | `registro_presenze.sql`, `partecipanti.sql` |
| 19 | `chiave_nome_accenti.sql` | confronto dei nomi senza accenti (`attendance_text_key`) | `identita_correzioni.sql` |

### 3. Script che non fanno parte della ricostruzione

- `test_aggiorna_chiave.sql`: serve solo a un database dove `test.sql` era già stato eseguito con la vecchia chiave del corso Base.
- `gradimento_controllo.sql`: sola lettura, verifica l'installazione di `gradimento.sql` (attese 11 righe "OK").

## Come sono stati verificati

Gli script del 23/12/2026 (`partecipanti*.sql`, `date_previste.sql`, `data_svolta.sql`, `presenze_identita.sql`
e la revisione di `test_identita.sql`) sono ricavati dalle definizioni reali del database: colonne, vincoli,
indici, RLS, policy e permessi letti dal catalogo; il corpo di `identify_test`, `accept_identity`,
`identify_presence` e `claim_attendance_seat` coincide carattere per carattere con quello in uso.

`identita_correzioni.sql` (24/12/2026) è ricavato dalle definizioni reali del database; il corpo delle quattro
funzioni è copiato dall'esportazione. È stato provato su PostgreSQL 16 con tabelle di base semplificate.

Non è stata eseguita una ricostruzione completa su un database vuoto.

## Aggiornamento specifico

Eseguire `corso_aggiornamento.sql` dopo `codici_corso.sql`, `registro_argomenti.sql` e `test.sql`, prima di pubblicare il codice.
