-- ============================================================================
-- File:            partecipanti.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/partecipanti.sql  (copia di archivio nel repo)
-- Dove eseguirlo:  editor SQL di Lovable Cloud, una sola volta, su un database che non ha ancora la tabella
-- Versione:        1.0
-- Ultima modifica: 23/12/2026
-- Origine:         ricavato dalle definizioni reali del database il 23/12/2026
-- Scopo:           partecipanti previsti di una sessione (tabella session_participants), riservati al formatore
-- ============================================================================
BEGIN;
CREATE TABLE public.session_participants (
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  last_name text NOT NULL,
  first_name text NOT NULL,
  class_name text NOT NULL,
  fiscal_code text NOT NULL,
  PRIMARY KEY (session_id, fiscal_code)
);
-- dati personali: nessun accesso senza login, fuori da realtime
REVOKE ALL ON public.session_participants FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_participants TO authenticated;
GRANT ALL ON public.session_participants TO service_role;
ALTER TABLE public.session_participants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "participants owner" ON public.session_participants FOR ALL TO authenticated
  USING (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())))
  WITH CHECK (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())));
COMMIT;
