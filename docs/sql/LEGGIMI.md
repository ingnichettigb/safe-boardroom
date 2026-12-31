<!-- File: LEGGIMI.md | Percorso: docs/sql/ | Ultima modifica: 2026-12-31 | Scopo: ordine di esecuzione degli script SQL -->

# Script SQL di SafeBoard

Questi script servono a ricostruire il database partendo da zero. Il database in uso li contiene già: **non vanno rieseguiti lì**.
Eccezioni: `identify_test_revoca.sql`, `aule_previste.sql`, `inviti.sql` e `corso_aggiornamento_preposti.sql`, `corso_integrazione.sql`, `corso_specifico_4h.sql`, `test_cartaceo.sql`, `test_cartaceo_foto.sql` e `firma_formatore.sql`, da eseguire una volta anche sul database in uso.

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
(`drizzle/migrations/meta/_journal.json`): una ricostruzione automatica lo salta, e il file 0015
che dipende da lui fallisce. Va quindi eseguito a mano, nella posizione indicata.

**Nota su `0016_registro_extra_topics.sql`.** È identico a `registro_argomenti.sql` (n. 12 dei moduli),
per questo non è in tabella: basta eseguire quello dei moduli.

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
| 10 | `orari_previsti.sql` | colonna `sessions.planned_times` | `data_svolta.sql` (solo per l'ordine delle colonne) |
| 11 | `presenze_identita.sql` | `identify_presence` e scelta del banco aggiornata | `test_identita.sql` |
| 12 | `registro_argomenti.sql` | argomenti aggiuntivi privati del Registro: `course_extra_topics` | base |
| 13 | `codici_corso.sql` | sigle e numerazione: `course_types`, `course_editions` | `corso_preposti.sql` |
| 14 | `corso_aggiornamento.sql` | corso Aggiornamento specifico | `codici_corso.sql`, `registro_argomenti.sql`, `test.sql` |
| 15 | `test_accesso.sql` | accesso al test, conferma dei dati, QR di emergenza: `enter_test`, `test_access`, `confirm_identity`, `associate_identity`, `test_presence`, colonna `course_tests.emergency_code` | `test.sql`, `test_identita.sql`, `partecipanti.sql` |
| 16 | `test_gestione.sql` | domande del test modificabili: `test_bank`, `test_versions`, `publish_test`, `get_test_key`, `test_paper`, `submit_paper`, colonne `version_id` e `question_ids` | `test.sql`, `test_identita.sql`, `test_accesso.sql` |
| 17 | `gradimento_gestione.sql` | domande del gradimento modificabili: `publish_survey`, `satisfaction_paper`, colonna `satisfaction_surveys.version_id` | `gradimento.sql`, `test_gestione.sql` |
| 18 | `presenze_stato.sql` | stato delle presenze e richieste di cambio banco: `seat_requests` | `presenze_identita.sql` |
| 19 | `registro_presenze.sql` | registro salvato per corso: `course_registers` | `presenze_stato.sql` |
| 20 | `identita_correzioni.sql` | scelta degli omonimi e correzioni del nome: `presence_links`, `name_corrections` | `registro_presenze.sql`, `partecipanti.sql` |
| 21 | `chiave_nome_accenti.sql` | confronto dei nomi senza accenti (`attendance_text_key`) | `identita_correzioni.sql` |
| 22 | `identify_test_revoca.sql` | toglie ai telefoni l'esecuzione di `identify_test` (vecchio flusso) | `test_identita.sql` |
| 23 | `aule_previste.sql` | colonna `sessions.planned_rooms` (aula di ogni seduta); **da eseguire anche sul database in uso** | base |
| 24 | `inviti.sql` | rubrica e registro degli inviti: `invite_contacts`, `invite_log`; **da eseguire anche sul database in uso** | base |
| 25 | `corso_aggiornamento_preposti.sql` | corso Aggiornamento preposti (FLAP06); **da eseguire anche sul database in uso** | `corso_aggiornamento.sql`, `test_gestione.sql` |
| 26 | `test_cartaceo.sql` | test su carta: `submit_paper_manual`; **da eseguire anche sul database in uso** | `test_gestione.sql`, `presenze_stato.sql` |
| 27 | `test_cartaceo_foto.sql` | foto del test su carta: `paper_test_uploads`, spazio privato `paper-tests`; **da eseguire anche sul database in uso** | `test_cartaceo.sql` |
| 28 | `corso_integrazione.sql` | corso Integrazione per cambio sede o mansione (FAI004); **da eseguire anche sul database in uso** | `corso_aggiornamento_preposti.sql`, `test_gestione.sql` |
| 29 | `corso_specifico_4h.sql` | corso specifico 4 ore (FSLP04, FSLPI04); **da eseguire anche sul database in uso** | `corso_integrazione.sql` |
| 30 | `firma_formatore.sql` | firma del formatore: `trainer_signature_default`, `session_signatures`, `signature_challenges`; **da eseguire anche sul database in uso** (controllo: `firma_formatore_controllo.sql`) | base |

**Note sull'ordine.** `test_accesso.sql` va prima di `test_gestione.sql`: il foglio del test (`test_paper`) usa gli stati
creati dal primo. `test_gestione.sql` e `gradimento_gestione.sql` sostituiscono due funzioni di script precedenti
(`test_status`, `submit_satisfaction`) e `test_accesso.sql` ne sostituisce una (`test_response_identity`): non rieseguire dopo di loro
`test.sql`, `test_identita.sql` o `gradimento.sql`.

**Dati iniziali.** I quattro script del 24/12/2026 non contengono dati. Su un database nuovo restano da caricare a parte:

- le risposte esatte delle domande di serie (`course_test_keys`) per i corsi diversi dal Base: senza di esse, o senza
  una versione pubblicata da «Gestione domande», il test di quei corsi non può essere corretto;
- lo spazio di archiviazione privato `post-speech` per l'audio dei post-it: nessuno script lo crea;
- le sigle dei corsi (`course_types`): `codici_corso.sql` le crea solo per gli utenti già esistenti quando viene eseguito.

Test e gradimento usano le domande di serie del programma finché il formatore non pubblica le proprie.

### 3. Script che non fanno parte della ricostruzione

- `test_aggiorna_chiave.sql`: serve solo a un database dove `test.sql` era già stato eseguito con la vecchia chiave del corso Base.
- `gradimento_controllo.sql`: sola lettura, verifica l'installazione di `gradimento.sql` (attese 11 righe "OK").

## Come sono stati verificati

`identify_test_revoca.sql`, `aule_previste.sql` e `inviti.sql` sono successivi alla prova di ricostruzione descritta sotto e non ne fanno parte.

Gli script del 23/12/2026 (`partecipanti*.sql`, `date_previste.sql`, `data_svolta.sql`, `presenze_identita.sql`
e la revisione di `test_identita.sql`) sono ricavati dalle definizioni reali del database: colonne, vincoli,
indici, RLS, policy e permessi letti dal catalogo; il corpo di `identify_test`, `accept_identity`,
`identify_presence` e `claim_attendance_seat` coincide carattere per carattere con quello in uso.

`identita_correzioni.sql` (24/12/2026) è ricavato dalle definizioni reali del database; il corpo delle quattro
funzioni è copiato dall'esportazione. È stato provato su PostgreSQL 16 con tabelle di base semplificate.

Gli script del 24/12/2026 (`orari_previsti.sql`, `test_accesso.sql`, `test_gestione.sql`, `gradimento_gestione.sql`)
sono ricavati dal catalogo del database reale; il corpo delle funzioni è copiato senza modifiche.

### Ricostruzione completa di prova (24/12/2026)

Tutti i 38 file elencati sopra (17 di base e 21 moduli) sono stati eseguiti nell'ordine indicato su un database vuoto
e separato (PostgreSQL 17.12, la stessa versione di quello in uso), senza errori. Il risultato è stato confrontato con
il catalogo del database reale: colonne, vincoli, indici, RLS, policy, permessi di tabelle e funzioni, corpo di tutte
le funzioni, trigger e tabelle in tempo reale coincidono, senza differenze.

Limiti della prova: il database di prova imita Lovable Cloud solo per ruoli (`anon`, `authenticated`, `service_role`),
`auth.uid()`, permessi predefiniti dello schema `public` e pubblicazione `supabase_realtime`. Non sono stati provati
lo spazio di archiviazione (audio dei post-it), l'accesso degli utenti e l'uso dell'app su quel database.

### codice_anno.sql (26/12/2026)

Da eseguire una volta, dopo la pubblicazione: antepone l'anno scolastico ai codici esistenti e crea `sessions_code_backup`.
