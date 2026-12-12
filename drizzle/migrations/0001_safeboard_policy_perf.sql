ALTER POLICY "sessions owner insert" ON public.sessions WITH CHECK (owner_id = (select auth.uid()));
ALTER POLICY "sessions owner update" ON public.sessions USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
ALTER POLICY "sessions owner delete" ON public.sessions USING (owner_id = (select auth.uid()));
CREATE INDEX IF NOT EXISTS sessions_owner_idx ON public.sessions(owner_id, created_at desc);
INSERT INTO public.sessions (code, title, owner_id) VALUES ('TEST42', 'Demo lezione', gen_random_uuid()) ON CONFLICT DO NOTHING;