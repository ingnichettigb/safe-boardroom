-- ============================================================================
-- File:            identita_correzioni.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/identita_correzioni.sql  (copia di archivio nel repo)
-- Dove eseguirlo:  solo su un database vuoto, dopo presenze_identita.sql, registro_presenze.sql e presenze_stato.sql
-- Versione:        1.0
-- Ultima modifica: 24/12/2026
-- Origine:         ricavato dalle definizioni reali del database il 24/12/2026
-- Scopo:           scelta degli omonimi in Regia e correzioni del nome segnalate dall'alunno
-- ============================================================================
BEGIN;

CREATE TABLE public.presence_links (
  seat_row_id uuid NOT NULL,
  session_id uuid NOT NULL,
  fiscal_code text NOT NULL,
  CONSTRAINT presence_links_pkey PRIMARY KEY (seat_row_id),
  CONSTRAINT presence_links_session_id_fiscal_code_key UNIQUE (session_id, fiscal_code),
  CONSTRAINT presence_links_fiscal_code_check CHECK (fiscal_code ~ '^[A-Z0-9]{16}$'),
  CONSTRAINT presence_links_seat_row_id_fkey FOREIGN KEY (seat_row_id) REFERENCES public.attendance_seats(id) ON DELETE CASCADE,
  CONSTRAINT presence_links_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE
);

CREATE TABLE public.name_corrections (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL,
  participant_token uuid NOT NULL,
  student_id uuid NOT NULL,
  old_last text NOT NULL,
  old_first text NOT NULL,
  new_last text NOT NULL,
  new_first text NOT NULL,
  status text NOT NULL DEFAULT 'attesa',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT name_corrections_pkey PRIMARY KEY (id),
  CONSTRAINT name_corrections_status_check CHECK (status IN ('attesa', 'accettata', 'rifiutata')),
  CONSTRAINT name_corrections_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE,
  CONSTRAINT name_corrections_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX name_corrections_attesa ON public.name_corrections (session_id, participant_token) WHERE status = 'attesa';

ALTER TABLE public.presence_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.name_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.presence_links, public.name_corrections FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.presence_links TO authenticated;
GRANT SELECT ON public.name_corrections TO authenticated;
GRANT ALL ON public.presence_links, public.name_corrections TO service_role;

CREATE POLICY "name corrections owner read" ON public.name_corrections FOR SELECT TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (SELECT auth.uid())));
CREATE POLICY "presence links owner" ON public.presence_links FOR ALL TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (SELECT auth.uid())))
  WITH CHECK (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (SELECT auth.uid()))
    AND seat_row_id IN (SELECT a.id FROM public.attendance_seats a WHERE a.session_id = presence_links.session_id));

CREATE OR REPLACE FUNCTION public.presence_student(_session_id uuid, _participant_token uuid)
 RETURNS SETOF students
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE s public.sessions; a public.attendance_seats; yr text; cf text; k text; ck text; n int;
BEGIN
  SELECT * INTO s FROM public.sessions WHERE id = _session_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO a FROM public.attendance_seats WHERE session_id = _session_id AND participant_token = _participant_token;
  IF NOT FOUND THEN RETURN; END IF;
  yr := COALESCE(s.school_year, (SELECT max(school_year) FROM public.students WHERE owner_id = s.owner_id));
  SELECT l.fiscal_code INTO cf FROM public.presence_links l WHERE l.seat_row_id = a.id;
  IF cf IS NOT NULL THEN
    RETURN QUERY SELECT * FROM public.students x WHERE x.owner_id = s.owner_id AND x.school_year = yr AND x.fiscal_code = cf;
    RETURN;
  END IF;
  k := public.attendance_name_key(a.student_name);
  ck := replace(public.attendance_text_key(COALESCE(a.student_class, s.class_name)), ' ', '');
  SELECT count(*) INTO n FROM public.students x WHERE x.owner_id = s.owner_id AND x.school_year = yr
    AND public.attendance_name_key(x.last_name || ' ' || x.first_name) = k;
  IF n > 1 THEN
    SELECT count(*) INTO n FROM public.students x WHERE x.owner_id = s.owner_id AND x.school_year = yr
      AND public.attendance_name_key(x.last_name || ' ' || x.first_name) = k
      AND replace(public.attendance_text_key(x.class_name), ' ', '') = ck;
    IF n <> 1 THEN RETURN; END IF;
    RETURN QUERY SELECT * FROM public.students x WHERE x.owner_id = s.owner_id AND x.school_year = yr
      AND public.attendance_name_key(x.last_name || ' ' || x.first_name) = k
      AND replace(public.attendance_text_key(x.class_name), ' ', '') = ck;
    RETURN;
  END IF;
  RETURN QUERY SELECT * FROM public.students x WHERE x.owner_id = s.owner_id AND x.school_year = yr
    AND public.attendance_name_key(x.last_name || ' ' || x.first_name) = k;
END; $function$;

REVOKE ALL ON FUNCTION public.presence_student(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.presence_student(uuid,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.my_presence_name(_session_id uuid, _participant_token uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('last_name', p.last_name, 'first_name', p.first_name,
    'status', (SELECT c.status FROM public.name_corrections c WHERE c.session_id = _session_id
               AND c.participant_token = _participant_token ORDER BY c.created_at DESC LIMIT 1))
  FROM public.presence_student(_session_id, _participant_token) p;
$function$;

REVOKE ALL ON FUNCTION public.my_presence_name(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_presence_name(uuid,uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.request_name_correction(_session_id uuid, _participant_token uuid, _last text, _first text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p public.students; l text := upper(regexp_replace(btrim(COALESCE(_last,'')), '\s+', ' ', 'g'));
  f text := upper(regexp_replace(btrim(COALESCE(_first,'')), '\s+', ' ', 'g'));
BEGIN
  IF length(l) NOT BETWEEN 1 AND 80 OR length(f) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  SELECT * INTO p FROM public.presence_student(_session_id, _participant_token);
  IF p.id IS NULL THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  INSERT INTO public.name_corrections(session_id, participant_token, student_id, old_last, old_first, new_last, new_first)
  VALUES (_session_id, _participant_token, p.id, p.last_name, p.first_name, l, f)
  ON CONFLICT (session_id, participant_token) WHERE status = 'attesa'
  DO UPDATE SET new_last = EXCLUDED.new_last, new_first = EXCLUDED.new_first, created_at = now();
END; $function$;

REVOKE ALL ON FUNCTION public.request_name_correction(uuid,uuid,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_name_correction(uuid,uuid,text,text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.resolve_name_correction(_id uuid, _accept boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c public.name_corrections; p public.students; own uuid := auth.uid(); oldk text; newk text; nuovo text;
  unico boolean; ids uuid[]; r record; d jsonb;
BEGIN
  SELECT x.* INTO c FROM public.name_corrections x JOIN public.sessions s ON s.id = x.session_id
    WHERE x.id = _id AND x.status = 'attesa' AND s.owner_id = own FOR UPDATE OF x;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF NOT _accept THEN UPDATE public.name_corrections SET status = 'rifiutata' WHERE id = _id; RETURN; END IF;
  SELECT * INTO p FROM public.students WHERE id = c.student_id AND owner_id = own;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  oldk := public.attendance_name_key(p.last_name || ' ' || p.first_name);
  nuovo := c.new_last || ' ' || c.new_first;
  newk := public.attendance_name_key(nuovo);
  -- con un omonimo del vecchio nome si toccano solo le righe sicuramente sue
  unico := (SELECT count(*) = 1 FROM public.students x WHERE x.owner_id = own AND x.school_year = p.school_year
            AND public.attendance_name_key(x.last_name || ' ' || x.first_name) = oldk);
  SELECT array_agg(s.id) INTO ids FROM public.sessions s WHERE s.owner_id = own
    AND COALESCE(s.school_year, p.school_year) = p.school_year;

  UPDATE public.students SET last_name = c.new_last, first_name = c.new_first WHERE id = p.id;
  UPDATE public.session_participants SET last_name = c.new_last, first_name = c.new_first
    WHERE session_id = ANY (ids) AND fiscal_code = p.fiscal_code;
  UPDATE public.test_identities SET last_name = c.new_last, first_name = c.new_first
    WHERE session_id = ANY (ids) AND (student_id = p.id OR fiscal_code = p.fiscal_code);
  FOR r IN SELECT a.id, a.session_id, a.participant_token FROM public.attendance_seats a
    LEFT JOIN public.presence_links l ON l.seat_row_id = a.id
    WHERE a.session_id = ANY (ids) AND (
      l.fiscal_code = p.fiscal_code
      OR (l.fiscal_code IS NULL AND unico AND public.attendance_name_key(a.student_name) = oldk)
      OR (a.session_id = c.session_id AND a.participant_token = c.participant_token))
  LOOP
    UPDATE public.attendance_seats SET student_name = nuovo WHERE id = r.id;
    UPDATE public.course_test_responses SET student_name = nuovo
      WHERE session_id = r.session_id AND participant_token = r.participant_token;
  END LOOP;

  -- Registri salvati: spunte ed esiti seguono il nome nuovo.
  IF unico THEN
    FOR r IN SELECT g.first_session_id, g.data FROM public.course_registers g WHERE g.first_session_id = ANY (ids) FOR UPDATE LOOP
      d := r.data;
      IF d->'ore' ? oldk AND oldk <> newk THEN
        d := jsonb_set(d, '{ore}', ((d->'ore') - oldk) || jsonb_build_object(newk, COALESCE(d->'ore'->newk, d->'ore'->oldk)));
      END IF;
      IF d->'esiti' ? oldk AND oldk <> newk THEN
        d := jsonb_set(d, '{esiti}', ((d->'esiti') - oldk) || jsonb_build_object(newk, COALESCE(d->'esiti'->newk, d->'esiti'->oldk)));
      END IF;
      IF jsonb_typeof(d->'righe') = 'array' THEN
        d := jsonb_set(d, '{righe}', COALESCE((SELECT jsonb_agg(
          CASE WHEN public.attendance_name_key(e->>'nome') = oldk
            THEN e || jsonb_build_object('nome', nuovo, 'key', CASE WHEN e->>'key' = oldk THEN newk ELSE e->>'key' END)
            ELSE e END ORDER BY i)
          FROM jsonb_array_elements(d->'righe') WITH ORDINALITY AS t(e, i)), '[]'::jsonb));
      END IF;
      IF jsonb_typeof(d->'sostituzioni') = 'array' THEN
        d := jsonb_set(d, '{sostituzioni}', COALESCE((SELECT jsonb_agg(
          e || jsonb_build_object(
            'entra', CASE WHEN public.attendance_name_key(e->>'entra') = oldk THEN nuovo ELSE e->>'entra' END,
            'esce', CASE WHEN public.attendance_name_key(e->'esce'->>'nome') = oldk
              THEN (e->'esce') || jsonb_build_object('nome', nuovo, 'cf', CASE WHEN e->'esce'->>'cf' = oldk THEN newk ELSE e->'esce'->>'cf' END)
              ELSE e->'esce' END) ORDER BY i)
          FROM jsonb_array_elements(d->'sostituzioni') WITH ORDINALITY AS t(e, i)), '[]'::jsonb));
      END IF;
      IF d IS DISTINCT FROM r.data THEN
        UPDATE public.course_registers SET data = d, updated_at = now() WHERE first_session_id = r.first_session_id;
      END IF;
    END LOOP;
  END IF;
  UPDATE public.name_corrections SET status = 'accettata' WHERE id = _id;
END; $function$;

REVOKE ALL ON FUNCTION public.resolve_name_correction(uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_name_correction(uuid,boolean) TO authenticated, service_role;
COMMIT;
