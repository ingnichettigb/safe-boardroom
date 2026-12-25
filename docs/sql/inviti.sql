-- ============================================================================
-- File:            inviti.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/inviti.sql
-- Dove eseguirlo:  editor SQL di Lovable Cloud, una sola volta
-- Versione:        1.0
-- Ultima modifica: 25/12/2026
-- Richiede:        base
-- Scopo:           rubrica dei destinatari (invite_contacts) e registro degli inviti inviati (invite_log),
--                  riservati al formatore
-- ============================================================================
BEGIN;
CREATE TABLE public.invite_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, email)
);
-- Una riga per corso, seduta e indirizzo: l'ultimo invito spedito.
CREATE TABLE public.invite_log (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  course_id uuid NOT NULL,
  sitting int NOT NULL,
  email text NOT NULL,
  sequence int NOT NULL DEFAULT 0,
  planned_date text NOT NULL,
  planned_time text NOT NULL DEFAULT '',
  room text NOT NULL DEFAULT '',
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, course_id, sitting, email)
);
-- dati personali: nessun accesso senza login, fuori da realtime
REVOKE ALL ON public.invite_contacts, public.invite_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invite_contacts, public.invite_log TO authenticated;
GRANT ALL ON public.invite_contacts, public.invite_log TO service_role;
ALTER TABLE public.invite_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invite contacts owner" ON public.invite_contacts FOR ALL TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "invite log owner" ON public.invite_log FOR ALL TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
COMMIT;
