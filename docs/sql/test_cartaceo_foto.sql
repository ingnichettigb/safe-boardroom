-- ============================================================================
-- File:            test_cartaceo_foto.sql
-- Percorso:        docs/sql/test_cartaceo_foto.sql
-- Ultima modifica: 28/12/2026
-- Scopo:           foto del test su carta (fase 2): caricamenti, archivio privato
-- Dove:            anche sul database in uso, PRIMA del push. Richiede test_cartaceo.sql
-- ============================================================================
BEGIN;
CREATE TABLE public.paper_test_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  participant_token uuid NOT NULL,
  student_name text NOT NULL,
  kind text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 minutes',
  status text NOT NULL DEFAULT 'in_attesa' CHECK (status IN ('in_attesa','pronto','archiviato','annullato')),
  pages_paths text[] NOT NULL DEFAULT '{}',
  response_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.paper_test_uploads FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.paper_test_uploads TO authenticated;
GRANT ALL ON public.paper_test_uploads TO service_role;
ALTER TABLE public.paper_test_uploads ENABLE ROW LEVEL SECURITY;
CREATE POLICY paper_owner ON public.paper_test_uploads FOR ALL TO authenticated
  USING (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())))
  WITH CHECK (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())));

-- Foto archiviate: collegate alla scheda appena salvata, nella stessa operazione.
CREATE FUNCTION public.paper_upload_archive() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.paper_test_uploads SET status = 'archiviato', response_id = NEW.id
    WHERE session_id = NEW.session_id AND participant_token = NEW.participant_token AND kind = NEW.kind AND status = 'pronto';
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.paper_upload_archive() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER course_test_responses_paper AFTER INSERT ON public.course_test_responses
  FOR EACH ROW EXECUTE FUNCTION public.paper_upload_archive();

-- Spazio privato: il telefono carica solo tramite il server; il formatore legge e cancella le sue.
INSERT INTO storage.buckets (id, name, public) VALUES ('paper-tests', 'paper-tests', false) ON CONFLICT (id) DO NOTHING;
CREATE POLICY paper_files_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'paper-tests' AND (storage.foldername(name))[1] IN (SELECT id::text FROM public.sessions WHERE owner_id = (select auth.uid())));
CREATE POLICY paper_files_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'paper-tests' AND (storage.foldername(name))[1] IN (SELECT id::text FROM public.sessions WHERE owner_id = (select auth.uid())));
COMMIT;

-- Controllo: attesi privato = true, permessi = 2, trigger = 1
SELECT (SELECT NOT public FROM storage.buckets WHERE id = 'paper-tests') AS privato,
  (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND policyname LIKE 'paper_files_%') AS permessi,
  (SELECT count(*) FROM pg_trigger WHERE tgname = 'course_test_responses_paper') AS trigger;
