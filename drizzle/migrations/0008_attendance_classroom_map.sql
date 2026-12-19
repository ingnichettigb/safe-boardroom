CREATE TABLE public.attendance_rooms (
  session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  hidden_seats text[] NOT NULL DEFAULT '{}',
  published boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.attendance_rooms TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_rooms TO authenticated;
GRANT ALL ON public.attendance_rooms TO service_role;
ALTER TABLE public.attendance_rooms ENABLE ROW LEVEL SECURITY;
-- The sessions policy already hides trashed sessions from everyone but the owner.
CREATE POLICY "attendance rooms public read" ON public.attendance_rooms FOR SELECT TO anon, authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s));
CREATE POLICY "attendance rooms owner insert" ON public.attendance_rooms FOR INSERT TO authenticated
  WITH CHECK (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));
CREATE POLICY "attendance rooms owner update" ON public.attendance_rooms FOR UPDATE TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())))
  WITH CHECK (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));
CREATE POLICY "attendance rooms owner delete" ON public.attendance_rooms FOR DELETE TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));

CREATE TABLE public.attendance_seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  seat_id text NOT NULL CHECK (seat_id ~ '^[SCD][1-5][1-3]$'),
  participant_token uuid NOT NULL,
  student_name text NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Deferrable so two students can swap desks in one statement.
  CONSTRAINT attendance_seats_seat_key UNIQUE (session_id, seat_id) DEFERRABLE INITIALLY IMMEDIATE,
  CONSTRAINT attendance_seats_participant_key UNIQUE (session_id, participant_token)
);
GRANT SELECT, UPDATE, DELETE ON public.attendance_seats TO authenticated;
GRANT ALL ON public.attendance_seats TO service_role;
ALTER TABLE public.attendance_seats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "attendance seats owner read" ON public.attendance_seats FOR SELECT TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));
CREATE POLICY "attendance seats owner update" ON public.attendance_seats FOR UPDATE TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())))
  WITH CHECK (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));
CREATE POLICY "attendance seats owner delete" ON public.attendance_seats FOR DELETE TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));

-- Students learn only which desks are taken and which one is theirs: never names or notes.
CREATE FUNCTION public.attendance_seat_status(_session_id uuid, _participant_token uuid)
RETURNS TABLE(seat_id text, mine boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.seat_id, COALESCE(a.participant_token = _participant_token, false)
  FROM public.attendance_seats a
  JOIN public.sessions s ON s.id = a.session_id
  WHERE a.session_id = _session_id AND s.deleted_at IS NULL;
$$;
REVOKE ALL ON FUNCTION public.attendance_seat_status(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.attendance_seat_status(uuid, uuid) TO anon, authenticated, service_role;

CREATE FUNCTION public.claim_attendance_seat(_session_id uuid, _participant_token uuid, _seat_id text, _student_name text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.attendance_rooms; nm text;
BEGIN
  IF _participant_token IS NULL THEN RAISE EXCEPTION 'INVALID_PARTICIPANT'; END IF;
  PERFORM 1 FROM public.sessions s WHERE s.id = _session_id AND s.deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'ROOM_CLOSED'; END IF;
  SELECT * INTO r FROM public.attendance_rooms ar WHERE ar.session_id = _session_id FOR SHARE;
  IF NOT FOUND OR NOT r.published THEN RAISE EXCEPTION 'ROOM_CLOSED'; END IF;
  IF _seat_id IS NULL OR _seat_id !~ '^[SCD][1-5][1-3]$' OR _seat_id = ANY (r.hidden_seats) THEN RAISE EXCEPTION 'INVALID_SEAT'; END IF;
  nm := btrim(COALESCE(_student_name, ''));
  IF length(nm) = 0 THEN RAISE EXCEPTION 'NAME_REQUIRED'; END IF;
  IF length(nm) > 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = _session_id AND a.participant_token = _participant_token) THEN
    RAISE EXCEPTION 'ALREADY_SEATED';
  END IF;
  BEGIN
    INSERT INTO public.attendance_seats(session_id, seat_id, participant_token, student_name)
    VALUES (_session_id, _seat_id, _participant_token, nm);
  EXCEPTION WHEN unique_violation THEN
    IF EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = _session_id AND a.participant_token = _participant_token) THEN
      RAISE EXCEPTION 'ALREADY_SEATED';
    END IF;
    RAISE EXCEPTION 'SEAT_TAKEN';
  END;
  RETURN _seat_id;
END; $$;
REVOKE ALL ON FUNCTION public.claim_attendance_seat(uuid, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_attendance_seat(uuid, uuid, text, text) TO anon, authenticated, service_role;

-- Runs as the caller: the owner-only UPDATE policy decides who may move students.
CREATE FUNCTION public.move_attendance_seat(_session_id uuid, _from text, _to text)
RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF _to IS NULL OR _to !~ '^[SCD][1-5][1-3]$' OR _from IS NULL OR _from = _to THEN RAISE EXCEPTION 'INVALID_SEAT'; END IF;
  IF EXISTS (SELECT 1 FROM public.attendance_rooms ar WHERE ar.session_id = _session_id AND _to = ANY (ar.hidden_seats)) THEN
    RAISE EXCEPTION 'INVALID_SEAT';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = _session_id AND a.seat_id = _from) THEN
    RAISE EXCEPTION 'SEAT_EMPTY';
  END IF;
  UPDATE public.attendance_seats a
  SET seat_id = CASE WHEN a.seat_id = _from THEN _to ELSE _from END
  WHERE a.session_id = _session_id AND a.seat_id IN (_from, _to);
END; $$;
REVOKE ALL ON FUNCTION public.move_attendance_seat(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.move_attendance_seat(uuid, text, text) TO authenticated, service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_seats;