ALTER TABLE public.sessions
  ADD COLUMN course_kind text,
  ADD COLUMN sitting smallint NOT NULL DEFAULT 1,
  ADD COLUMN first_session_id uuid,
  ADD CONSTRAINT sessions_course_kind_check
    CHECK (course_kind IS NULL OR course_kind IN ('base', 'specifico')),
  ADD CONSTRAINT sessions_sitting_check
    CHECK (sitting IN (1, 2)),
  ADD CONSTRAINT sessions_first_session_id_fkey
    FOREIGN KEY (first_session_id) REFERENCES public.sessions(id) ON DELETE SET NULL,
  ADD CONSTRAINT sessions_sitting_first_session_check
    CHECK ((sitting = 1 AND first_session_id IS NULL) OR (sitting = 2 AND first_session_id IS NOT NULL));

-- At most one second sitting per first session; also serves as the foreign-key index.
CREATE UNIQUE INDEX sessions_first_session_id_key
  ON public.sessions (first_session_id)
  WHERE first_session_id IS NOT NULL;

-- SECURITY INVOKER: the lookup runs with the caller's own access to sessions.
CREATE FUNCTION public.sessions_check_first_session_owner() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NEW.first_session_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.sessions f
    WHERE f.id = NEW.first_session_id AND f.owner_id = NEW.owner_id
  ) THEN
    RAISE EXCEPTION 'FIRST_SESSION_NOT_OWNED' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.sessions_check_first_session_owner() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER sessions_check_first_session_owner
  BEFORE INSERT OR UPDATE OF first_session_id, owner_id ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_check_first_session_owner();