-- File: registro_argomenti.sql | Percorso: docs/sql/ | Ultima mod.: 23/12/2026
-- Scopo: argomenti aggiuntivi privati per tipo di corso.
CREATE TABLE IF NOT EXISTS public.course_extra_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  course_kind text NOT NULL CONSTRAINT course_extra_topics_kind_check CHECK (course_kind IN ('base', 'specifico', 'evacuazione', 'preposti')),
  sort_order integer NOT NULL DEFAULT 0,
  text text NOT NULL DEFAULT '' CONSTRAINT course_extra_topics_text_max_length CHECK (char_length(text) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS course_extra_topics_owner_kind_idx ON public.course_extra_topics (owner_id, course_kind, sort_order, created_at);
REVOKE ALL ON TABLE public.course_extra_topics FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.course_extra_topics TO authenticated;
GRANT ALL ON TABLE public.course_extra_topics TO service_role;
ALTER TABLE public.course_extra_topics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS course_extra_topics_select_owner ON public.course_extra_topics;
CREATE POLICY course_extra_topics_select_owner ON public.course_extra_topics FOR SELECT TO authenticated USING ((select auth.uid()) = owner_id);
DROP POLICY IF EXISTS course_extra_topics_insert_owner ON public.course_extra_topics;
CREATE POLICY course_extra_topics_insert_owner ON public.course_extra_topics FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = owner_id);
DROP POLICY IF EXISTS course_extra_topics_update_owner ON public.course_extra_topics;
CREATE POLICY course_extra_topics_update_owner ON public.course_extra_topics FOR UPDATE TO authenticated USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);
DROP POLICY IF EXISTS course_extra_topics_delete_owner ON public.course_extra_topics;
CREATE POLICY course_extra_topics_delete_owner ON public.course_extra_topics FOR DELETE TO authenticated USING ((select auth.uid()) = owner_id);
CREATE OR REPLACE FUNCTION public.course_extra_topics_set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.course_extra_topics_set_updated_at() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS course_extra_topics_set_updated_at ON public.course_extra_topics;
CREATE TRIGGER course_extra_topics_set_updated_at BEFORE UPDATE ON public.course_extra_topics FOR EACH ROW EXECUTE FUNCTION public.course_extra_topics_set_updated_at();
