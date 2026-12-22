-- ============================================================================
-- File:            gradimento_controllo.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/gradimento_controllo.sql  (copia di archivio nel repo)
-- Dove eseguirlo:  editor SQL di Lovable Cloud, dopo gradimento.sql
-- Versione:        1.0
-- Ultima modifica: 22/12/2026
-- Autore:          preparato da Claude per Dott. Ing. Nichetti Gian Battista
-- Scopo:           verifica l'installazione di gradimento.sql 1.0 (sola lettura)
-- Esito atteso:    11 righe, tutte "OK"
-- ============================================================================
WITH tab AS (
  SELECT c.oid, c.relname, c.relrowsecurity
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relkind = 'r'
    AND c.relname IN ('satisfaction_surveys','satisfaction_responses','satisfaction_authors')
), fun AS (
  SELECT p.oid, p.proname, p.prosecdef
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname IN ('satisfaction_status','submit_satisfaction')
), checks(n, controllo, atteso, trovato) AS (
  SELECT 1, 'Tabelle create', 3, count(*) FROM tab
  UNION ALL SELECT 2, 'Colonne totali', 15, count(*) FROM pg_attribute a JOIN tab t ON t.oid = a.attrelid
    WHERE a.attnum > 0 AND NOT a.attisdropped
  UNION ALL SELECT 3, 'Tabelle con RLS attiva', 3, count(*) FROM tab WHERE relrowsecurity
  UNION ALL SELECT 4, 'Regole di accesso (policy)', 4, count(*) FROM pg_policy p JOIN tab t ON t.oid = p.polrelid
  UNION ALL SELECT 5, 'Vincoli (chiavi, controlli, collegamenti)', 10, count(*) FROM pg_constraint k JOIN tab t ON t.oid = k.conrelid
    WHERE k.contype IN ('p','u','c','f')
  UNION ALL SELECT 6, 'Funzioni per il telefono, protette', 2, count(*) FROM fun WHERE prosecdef
  UNION ALL SELECT 7, 'Funzioni richiamabili dagli alunni', 2, count(*) FROM fun WHERE has_function_privilege('anon', oid, 'EXECUTE')
  UNION ALL SELECT 8, 'Tabelle accessibili agli alunni', 0, count(*) FROM tab
    WHERE has_table_privilege('anon', oid, 'SELECT,INSERT,UPDATE,DELETE')
  UNION ALL SELECT 9, 'Schede o autori scrivibili dal formatore', 0, count(*) FROM tab
    WHERE relname <> 'satisfaction_surveys' AND has_table_privilege('authenticated', oid, 'INSERT,UPDATE')
  UNION ALL SELECT 10, 'Indice sugli autori', 1, count(*) FROM pg_indexes
    WHERE schemaname = 'public' AND indexname = 'satisfaction_authors_session_id_idx'
  UNION ALL SELECT 11, 'Contatore in tempo reale', 1, count(*) FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'satisfaction_responses'
)
SELECT n, controllo, atteso, trovato,
       CASE WHEN atteso = trovato THEN 'OK' ELSE 'DA CONTROLLARE' END AS esito
FROM checks ORDER BY n;
