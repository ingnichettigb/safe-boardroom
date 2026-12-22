-- SafeBoard: test finale. Eseguire tutto il file UNA sola volta nell'editor SQL.
BEGIN;
CREATE TABLE public.course_tests (
  session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('base','specifico')),
  is_open boolean NOT NULL DEFAULT false,
  shuffle boolean NOT NULL DEFAULT false,
  timer_ends_at timestamptz
);
CREATE TABLE public.course_test_keys (
  kind text PRIMARY KEY CHECK (kind IN ('base','specifico')),
  correct smallint[] NOT NULL
);
CREATE TABLE public.course_test_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  participant_token uuid NOT NULL,
  kind text NOT NULL,
  answers smallint[] NOT NULL,
  correct boolean[] NOT NULL,
  score smallint NOT NULL,
  student_name text NOT NULL,
  seat_id text NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, participant_token)
);
REVOKE ALL ON public.course_tests, public.course_test_keys, public.course_test_responses FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.course_tests TO authenticated;
GRANT SELECT, DELETE ON public.course_test_responses TO authenticated;
GRANT ALL ON public.course_tests, public.course_test_keys, public.course_test_responses TO service_role;
ALTER TABLE public.course_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_test_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_test_responses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "course tests owner" ON public.course_tests FOR ALL TO authenticated
  USING (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())))
  WITH CHECK (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())));
CREATE POLICY "course test responses read" ON public.course_test_responses FOR SELECT TO authenticated
  USING (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())));
CREATE POLICY "course test responses delete" ON public.course_test_responses FOR DELETE TO authenticated
  USING (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())));

CREATE FUNCTION public.test_status(_session_id uuid, _participant_token uuid)
RETURNS TABLE(kind text, is_open boolean, shuffle boolean, timer_ends_at timestamptz, server_now timestamptz, seated boolean, already_sent boolean)
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT t.kind, COALESCE(t.is_open, false), COALESCE(t.shuffle, false), t.timer_ends_at, clock_timestamp(),
    EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = s.id AND a.participant_token = _participant_token),
    EXISTS (SELECT 1 FROM public.course_test_responses r WHERE r.session_id = s.id AND r.participant_token = _participant_token)
  FROM public.sessions s LEFT JOIN public.course_tests t ON t.session_id = s.id
  WHERE s.id = _session_id AND s.deleted_at IS NULL;
$$;

CREATE FUNCTION public.set_test_timer(_session_id uuid, _minutes int)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE k text;
BEGIN
  SELECT CASE WHEN s.course_kind = 'specifico' THEN 'specifico' ELSE 'base' END INTO k
    FROM public.sessions s WHERE s.id = _session_id AND s.owner_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  IF _minutes NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'INVALID_MINUTES'; END IF;
  INSERT INTO public.course_tests(session_id, kind, timer_ends_at)
    VALUES (_session_id, k, now() + make_interval(mins => _minutes))
    ON CONFLICT (session_id) DO UPDATE SET timer_ends_at = EXCLUDED.timer_ends_at;
END; $$;

CREATE FUNCTION public.submit_test(_session_id uuid, _participant_token uuid, _kind text, _answers smallint[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE t public.course_tests; a public.attendance_seats; k smallint[]; esiti boolean[] := '{}'; punti int := 0;
BEGIN
  SELECT c.* INTO t FROM public.course_tests c JOIN public.sessions s ON s.id = c.session_id
    WHERE c.session_id = _session_id AND c.is_open AND s.deleted_at IS NULL FOR SHARE OF c;
  IF NOT FOUND OR t.kind IS DISTINCT FROM _kind THEN RAISE EXCEPTION 'TEST_CLOSED'; END IF;
  IF now() > t.timer_ends_at + interval '20 seconds' THEN RAISE EXCEPTION 'TIME_UP'; END IF;
  SELECT * INTO a FROM public.attendance_seats x
    WHERE x.session_id = _session_id AND x.participant_token = _participant_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_SEATED'; END IF;
  SELECT correct INTO k FROM public.course_test_keys WHERE kind = _kind;
  IF k IS NULL OR _answers IS NULL OR array_length(_answers, 1) IS DISTINCT FROM array_length(k, 1) THEN
    RAISE EXCEPTION 'INVALID_ANSWERS';
  END IF;
  FOR i IN 1..array_length(k, 1) LOOP
    -- risposte vuote ammesse solo allo scadere del tempo
    IF COALESCE(_answers[i], 0) = 0 AND (t.timer_ends_at IS NULL OR now() < t.timer_ends_at - interval '3 seconds') THEN
      RAISE EXCEPTION 'MISSING_ANSWER';
    END IF;
    esiti := esiti || COALESCE(_answers[i] = k[i], false);
    IF _answers[i] = k[i] THEN punti := punti + 1; END IF;
  END LOOP;
  INSERT INTO public.course_test_responses(session_id, participant_token, kind, answers, correct, score, student_name, seat_id)
    VALUES (_session_id, _participant_token, _kind, _answers, esiti, punti, a.student_name, a.seat_id);
END; $$;

REVOKE ALL ON FUNCTION public.test_status(uuid, uuid), public.set_test_timer(uuid, int), public.submit_test(uuid, uuid, text, smallint[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.test_status(uuid, uuid), public.submit_test(uuid, uuid, text, smallint[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_test_timer(uuid, int) TO authenticated;

-- Risposte esatte
INSERT INTO public.course_test_keys(kind, correct) VALUES ('base', ARRAY[1,2,1,2,2,1,1,1,1,2,1,2,2,3,2,1,2,2,1,2,1,2,2,1,1,1,1,2,1,3]);
COMMIT;
