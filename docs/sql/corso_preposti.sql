-- Corso Preposti: tre sedute. Eseguire UNA volta nell'editor SQL (dopo corso_evacuazione.sql).
BEGIN;
ALTER TABLE public.sessions DROP CONSTRAINT IF EXISTS sessions_sitting_check;
ALTER TABLE public.sessions ADD CONSTRAINT sessions_sitting_check
  CHECK (sitting IN (1, 2) OR (sitting = 3 AND course_kind = 'preposti'));
ALTER TABLE public.sessions DROP CONSTRAINT IF EXISTS sessions_sitting_first_session_check;
ALTER TABLE public.sessions ADD CONSTRAINT sessions_sitting_first_session_check
  CHECK ((sitting = 1 AND first_session_id IS NULL) OR (sitting > 1 AND first_session_id IS NOT NULL));
-- una sola seduta per numero, per ogni corso
DROP INDEX IF EXISTS public.sessions_first_session_id_key;
CREATE UNIQUE INDEX sessions_first_session_id_key
  ON public.sessions (first_session_id, sitting) WHERE first_session_id IS NOT NULL;
COMMIT;
