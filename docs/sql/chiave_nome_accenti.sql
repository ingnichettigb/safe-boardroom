-- ============================================================================
-- File:            chiave_nome_accenti.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/chiave_nome_accenti.sql
-- Dove eseguirlo:  editor SQL di Lovable Cloud, dopo identita_correzioni.sql
-- Versione:        1.0
-- Ultima modifica: 24/12/2026
-- Scopo:           confronto dei nomi senza accenti per tutte le lettere (es. Popović = Popovic), come nell'app
-- ============================================================================
CREATE OR REPLACE FUNCTION public.attendance_text_key(_s text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT btrim(regexp_replace(
    regexp_replace(lower(normalize(COALESCE(_s, ''), NFD)), '[\u0300-\u036f]', '', 'g'),
    '[^a-z0-9]+', ' ', 'g'));
$$;
