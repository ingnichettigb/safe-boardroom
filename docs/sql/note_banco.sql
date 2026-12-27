-- ============================================================================
-- File:            note_banco.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/note_banco.sql
-- Dove eseguirlo:  editor SQL di Lovable Cloud, PRIMA di caricare lo ZIP
-- Versione:        1.0
-- Ultima modifica: 27/12/2026
-- Scopo:           note di comportamento al banco o alla persona, visibili solo al formatore
-- ============================================================================
BEGIN;
CREATE TABLE public.trainer_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  seat_id text NOT NULL,
  person_name text,               -- NULL = nota al banco, ancora da assegnare
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX trainer_notes_session ON public.trainer_notes(session_id);
REVOKE ALL ON public.trainer_notes FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.trainer_notes TO authenticated;
GRANT UPDATE (person_name) ON public.trainer_notes TO authenticated;  -- testo e ora non si modificano
GRANT ALL ON public.trainer_notes TO service_role;
ALTER TABLE public.trainer_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "trainer notes owner" ON public.trainer_notes FOR ALL TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())))
  WITH CHECK (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));
-- L'ora la decide il server, non il computer.
CREATE FUNCTION public.trainer_notes_ora() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN NEW.created_at := now(); RETURN NEW; END; $$;
CREATE TRIGGER ora BEFORE INSERT ON public.trainer_notes FOR EACH ROW EXECUTE FUNCTION public.trainer_notes_ora();
-- Se il nome di un alunno viene corretto, le sue note lo seguono.
CREATE FUNCTION public.trainer_notes_rinomina() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.trainer_notes n SET person_name = upper(NEW.student_name)
  WHERE n.person_name = OLD.student_name AND n.session_id IN (SELECT public.course_session_ids(NEW.session_id));
  RETURN NULL;
END; $$;
REVOKE ALL ON FUNCTION public.trainer_notes_rinomina() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER rinomina_note AFTER UPDATE OF student_name ON public.attendance_seats
  FOR EACH ROW WHEN (OLD.student_name IS DISTINCT FROM NEW.student_name)
  EXECUTE FUNCTION public.trainer_notes_rinomina();
COMMIT;
SELECT CASE WHEN to_regclass('public.trainer_notes') IS NOT NULL THEN 'OK note_banco' ELSE 'MANCA' END AS esito;
