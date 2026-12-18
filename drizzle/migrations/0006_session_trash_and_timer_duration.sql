ALTER TABLE public.sessions ADD COLUMN deleted_at timestamptz;
ALTER TABLE public.sessions ADD COLUMN timer_duration_ms integer;

ALTER POLICY "sessions public read" ON public.sessions
  USING (deleted_at IS NULL OR owner_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.session_open(_session uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = _session AND NOT s.locked AND s.deleted_at IS NULL);
$$;

CREATE OR REPLACE FUNCTION public.submit_session_post(_session_id uuid, _participant_token uuid, _title text, _subtitle text, _description text, _color text, _signer_name text DEFAULT NULL)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s public.sessions; n integer; post_id uuid; signer text;
BEGIN
IF _participant_token IS NULL THEN RAISE EXCEPTION 'INVALID_PARTICIPANT'; END IF;
SELECT * INTO s FROM public.sessions WHERE id = _session_id FOR UPDATE;
-- A session in the trash accepts nothing until the trainer restores it.
IF NOT FOUND OR s.locked OR s.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'SESSION_CLOSED'; END IF;
IF _title IS NULL OR length(btrim(_title)) NOT BETWEEN 1 AND 50 OR _subtitle IS NULL OR length(btrim(_subtitle)) NOT BETWEEN 1 AND 80 OR _description IS NULL OR length(btrim(_description)) = 0 OR array_length(regexp_split_to_array(btrim(_description), E'\\s+'),1) > 45 OR _color IS NULL OR _color NOT IN ('yellow','blue','mint','pink') THEN RAISE EXCEPTION 'INVALID_POST'; END IF;
signer := btrim(COALESCE(_signer_name, ''));
IF s.require_signature AND length(signer) = 0 THEN RAISE EXCEPTION 'SIGNATURE_REQUIRED'; END IF;
IF length(signer) > 80 THEN RAISE EXCEPTION 'INVALID_POST'; END IF;
INSERT INTO public.session_submissions(session_id,participant_token) VALUES (_session_id,_participant_token) ON CONFLICT DO NOTHING;
SELECT submission_count INTO n FROM public.session_submissions WHERE session_id=_session_id AND participant_token=_participant_token;
IF n >= 1 AND NOT s.allow_multiple_submissions THEN RAISE EXCEPTION 'SUBMISSION_LIMIT'; END IF;
INSERT INTO public.posts(session_id,title,subtitle,description,color,status,approved_at,discussed) VALUES (_session_id,btrim(_title),btrim(_subtitle),btrim(_description),_color,'pending',NULL,false) RETURNING id INTO post_id;
-- The name is stored only while the trainer asks for it; otherwise the post stays anonymous.
IF s.require_signature THEN INSERT INTO public.post_signatures(post_id, session_id, signer_name) VALUES (post_id, _session_id, signer); END IF;
UPDATE public.session_submissions SET submission_count=submission_count+1 WHERE session_id=_session_id AND participant_token=_participant_token;
RETURN post_id;
END; $function$;