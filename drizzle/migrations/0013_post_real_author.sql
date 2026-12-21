-- Real author of a post-it: owner-only, never on posts, never in realtime.
CREATE TABLE public.post_authors (
  post_id uuid PRIMARY KEY REFERENCES public.posts(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  real_author_name text NOT NULL,
  seat_id text NOT NULL
);
CREATE INDEX post_authors_session_id_idx ON public.post_authors (session_id);
GRANT SELECT ON public.post_authors TO authenticated;
GRANT ALL ON public.post_authors TO service_role;
ALTER TABLE public.post_authors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "post authors owner read" ON public.post_authors FOR SELECT TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (SELECT auth.uid())));
COMMENT ON TABLE public.post_authors IS 'Name and desk of the student whose phone sent the post, snapshotted at submission from attendance_seats. Written only by submit_session_post; no row = not identified.';

CREATE OR REPLACE FUNCTION public.submit_session_post(_session_id uuid, _participant_token uuid, _title text, _subtitle text, _description text, _color text, _signer_name text DEFAULT NULL, _read_seconds integer DEFAULT NULL)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s public.sessions; n integer; new_post_id uuid; signer text;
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
-- The reading time comes from the student's phone; it is only kept within sane bounds.
INSERT INTO public.posts(session_id,title,subtitle,description,color,status,approved_at,discussed,read_seconds) VALUES (_session_id,btrim(_title),btrim(_subtitle),btrim(_description),_color,'pending',NULL,false,LEAST(GREATEST(_read_seconds, 4), 90)) RETURNING id INTO new_post_id;
-- The name is stored only while the trainer asks for it; otherwise the post stays anonymous.
IF s.require_signature THEN INSERT INTO public.post_signatures(post_id, session_id, signer_name) VALUES (new_post_id, _session_id, signer); END IF;
-- Real author for the trainer only: the desk this phone registered at in Presenze, if any.
INSERT INTO public.post_authors(post_id, session_id, real_author_name, seat_id)
  SELECT new_post_id, _session_id, a.student_name, a.seat_id FROM public.attendance_seats a
  WHERE a.session_id = _session_id AND a.participant_token = _participant_token;
UPDATE public.session_submissions SET submission_count=submission_count+1 WHERE session_id=_session_id AND participant_token=_participant_token;
RETURN new_post_id;
END; $function$;
REVOKE ALL ON FUNCTION public.submit_session_post(uuid, uuid, text, text, text, text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_session_post(uuid, uuid, text, text, text, text, text, integer) TO anon, authenticated, service_role;