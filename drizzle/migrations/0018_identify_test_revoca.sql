-- ============================================================================
-- File:            identify_test_revoca.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/identify_test_revoca.sql
-- Dove eseguirlo:  sul database in uso (una volta) e nelle ricostruzioni, dopo gli altri moduli.
-- Versione:        1.0
-- Ultima modifica: 24/12/2026
-- Richiede:        test_identita.sql
-- Scopo:           toglie l'esecuzione di identify_test (vecchio flusso, non chiamata dall'app)
--                  ai telefoni e agli utenti. La funzione non viene cancellata.
-- Per annullare:   GRANT EXECUTE ON FUNCTION public.identify_test(uuid,uuid,text,text,text,text,text,date,text)
--                  TO anon, authenticated;
-- ============================================================================
REVOKE ALL ON FUNCTION public.identify_test(uuid,uuid,text,text,text,text,text,date,text)
  FROM PUBLIC, anon, authenticated;
