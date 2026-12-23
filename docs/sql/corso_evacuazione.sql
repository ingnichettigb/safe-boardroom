-- Aggiunge il corso Evacuazione (e predispone Preposti). Eseguire UNA volta nell'editor SQL.
BEGIN;
ALTER TABLE public.sessions DROP CONSTRAINT IF EXISTS sessions_course_kind_check;
ALTER TABLE public.sessions ADD CONSTRAINT sessions_course_kind_check
  CHECK (course_kind IS NULL OR course_kind IN ('base','specifico','evacuazione','preposti'));

-- il timer del test propone il test del corso della sessione
CREATE OR REPLACE FUNCTION public.set_test_timer(_session_id uuid, _minutes int)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE k text;
BEGIN
  SELECT COALESCE(s.course_kind, 'base') INTO k
    FROM public.sessions s WHERE s.id = _session_id AND s.owner_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF _minutes NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'INVALID_MINUTES'; END IF;
  INSERT INTO public.course_tests(session_id, kind, timer_ends_at)
    VALUES (_session_id, k, now() + make_interval(mins => _minutes))
    ON CONFLICT (session_id) DO UPDATE SET timer_ends_at = EXCLUDED.timer_ends_at;
END; $$;
COMMIT;
