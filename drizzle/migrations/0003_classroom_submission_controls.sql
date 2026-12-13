ALTER TABLE public.sessions ADD COLUMN allow_multiple_submissions boolean NOT NULL DEFAULT false, ADD COLUMN projector_speech_visible boolean NOT NULL DEFAULT true;
ALTER TABLE public.posts ADD COLUMN discussed boolean NOT NULL DEFAULT false;
CREATE TABLE public.session_submissions (session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE, participant_token uuid NOT NULL, submission_count integer NOT NULL DEFAULT 0 CHECK (submission_count >= 0), PRIMARY KEY (session_id, participant_token));
GRANT ALL ON public.session_submissions TO service_role;
ALTER TABLE public.session_submissions ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.participant_submission_count(_session_id uuid, _participant_token uuid) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT COALESCE((SELECT submission_count FROM public.session_submissions WHERE session_id = _session_id AND participant_token = _participant_token), 0); $$;
REVOKE ALL ON FUNCTION public.participant_submission_count(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.participant_submission_count(uuid,uuid) TO anon, authenticated;
CREATE FUNCTION public.submit_session_post(_session_id uuid, _participant_token uuid, _title text, _subtitle text, _description text, _color text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.sessions; n integer; post_id uuid;
BEGIN
IF _participant_token IS NULL THEN RAISE EXCEPTION 'INVALID_PARTICIPANT'; END IF;
SELECT * INTO s FROM public.sessions WHERE id = _session_id FOR UPDATE;
IF NOT FOUND OR s.locked THEN RAISE EXCEPTION 'SESSION_CLOSED'; END IF;
IF _title IS NULL OR length(btrim(_title)) NOT BETWEEN 1 AND 50 OR _subtitle IS NULL OR length(btrim(_subtitle)) NOT BETWEEN 1 AND 80 OR _description IS NULL OR length(btrim(_description)) = 0 OR array_length(regexp_split_to_array(btrim(_description), E'\\s+'),1) > 45 OR _color IS NULL OR _color NOT IN ('yellow','blue','mint','pink') THEN RAISE EXCEPTION 'INVALID_POST'; END IF;
INSERT INTO public.session_submissions(session_id,participant_token) VALUES (_session_id,_participant_token) ON CONFLICT DO NOTHING;
SELECT submission_count INTO n FROM public.session_submissions WHERE session_id=_session_id AND participant_token=_participant_token;
IF n >= 1 AND NOT s.allow_multiple_submissions THEN RAISE EXCEPTION 'SUBMISSION_LIMIT'; END IF;
INSERT INTO public.posts(session_id,title,subtitle,description,color,status,approved_at,discussed) VALUES (_session_id,btrim(_title),btrim(_subtitle),btrim(_description),_color,'pending',NULL,false) RETURNING id INTO post_id;
UPDATE public.session_submissions SET submission_count=submission_count+1 WHERE session_id=_session_id AND participant_token=_participant_token;
RETURN post_id;
END; $$;
REVOKE ALL ON FUNCTION public.submit_session_post(uuid,uuid,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_session_post(uuid,uuid,text,text,text,text) TO anon, authenticated;
REVOKE INSERT ON public.posts FROM anon, authenticated;
COMMENT ON TABLE public.session_submissions IS 'Private per-session anonymous submission counters; tokens never appear in public posts. Counts survive discarded posts.';