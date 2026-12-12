CREATE TABLE public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text,
  owner_id uuid NOT NULL,
  locked boolean NOT NULL DEFAULT false,
  featured_post_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 50),
  subtitle text NOT NULL CHECK (char_length(subtitle) BETWEEN 1 AND 80),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 600),
  color text NOT NULL CHECK (color IN ('yellow','blue','mint','pink')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved')),
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX posts_session_idx ON public.posts(session_id);
GRANT SELECT ON public.sessions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sessions TO authenticated;
GRANT SELECT, INSERT ON public.posts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions public read" ON public.sessions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "sessions owner insert" ON public.sessions FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
CREATE POLICY "sessions owner update" ON public.sessions FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY "sessions owner delete" ON public.sessions FOR DELETE TO authenticated USING (owner_id = auth.uid());

CREATE OR REPLACE FUNCTION public.is_session_owner(_session uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = _session AND s.owner_id = auth.uid());
$$;
CREATE OR REPLACE FUNCTION public.session_open(_session uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = _session AND NOT s.locked);
$$;
CREATE OR REPLACE FUNCTION public.session_post_count(_code text) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT count(*)::int FROM public.posts p JOIN public.sessions s ON s.id = p.session_id WHERE s.code = _code;
$$;
GRANT EXECUTE ON FUNCTION public.session_post_count(text) TO anon, authenticated;

CREATE POLICY "posts read approved or owner" ON public.posts FOR SELECT TO anon, authenticated
  USING (status = 'approved' OR public.is_session_owner(session_id));
CREATE POLICY "posts anonymous submit" ON public.posts FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending' AND approved_at IS NULL AND public.session_open(session_id));
CREATE POLICY "posts owner update" ON public.posts FOR UPDATE TO authenticated
  USING (public.is_session_owner(session_id)) WITH CHECK (public.is_session_owner(session_id));
CREATE POLICY "posts owner delete" ON public.posts FOR DELETE TO authenticated
  USING (public.is_session_owner(session_id));

ALTER PUBLICATION supabase_realtime ADD TABLE public.posts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.sessions;