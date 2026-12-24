-- ============================================================================
-- File:            registro_presenze.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/registro_presenze.sql
-- Dove eseguirlo:  editor SQL di Lovable Cloud, dopo presenze_stato.sql
-- Versione:        1.0
-- Ultima modifica: 24/12/2026
-- Scopo:           registro salvato per corso, limite di 35 alunni, subentro
-- ============================================================================
BEGIN;
CREATE TABLE public.course_registers (
  first_session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  data jsonb NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.course_registers FROM anon, authenticated;
GRANT SELECT ON public.course_registers TO authenticated;
GRANT ALL ON public.course_registers TO service_role;
ALTER TABLE public.course_registers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "registers owner read" ON public.course_registers FOR SELECT TO authenticated
  USING (first_session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));

CREATE FUNCTION public.save_register(_first_session_id uuid, _patch jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = _first_session_id AND s.owner_id = (select auth.uid())) THEN
    RAISE EXCEPTION 'NOT_OWNER';
  END IF;
  INSERT INTO public.course_registers AS r(first_session_id, data) VALUES (_first_session_id, _patch - 'sostituzioni')
  ON CONFLICT (first_session_id) DO UPDATE SET data = r.data || (_patch - 'sostituzioni'), updated_at = now();
END; $$;
REVOKE ALL ON FUNCTION public.save_register(uuid,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_register(uuid,jsonb) TO authenticated, service_role;

ALTER TABLE public.seat_requests ADD COLUMN kind text NOT NULL DEFAULT 'banco' CHECK (kind IN ('banco','limite'));

-- Tutte le sedute del corso di una sessione (uso interno).
CREATE FUNCTION public.course_session_ids(_sid uuid)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT x.id FROM public.sessions s JOIN public.sessions x
    ON COALESCE(x.first_session_id, x.id) = COALESCE(s.first_session_id, s.id)
  WHERE s.id = _sid AND x.deleted_at IS NULL;
$$;

-- Vero se il nome e' nuovo e il corso ha gia' 35 alunni.
CREATE FUNCTION public.register_full(_sid uuid, _name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH nomi AS (
    SELECT public.attendance_name_key(p.last_name || ' ' || p.first_name) AS k FROM public.session_participants p
      WHERE p.session_id IN (SELECT public.course_session_ids(_sid))
    UNION
    SELECT public.attendance_name_key(a.student_name) FROM public.attendance_seats a
      WHERE a.session_id IN (SELECT public.course_session_ids(_sid))
  )
  SELECT count(*) >= 35 AND NOT COALESCE(bool_or(k = public.attendance_name_key(_name)), false) FROM nomi;
$$;
REVOKE ALL ON FUNCTION public.course_session_ids(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.register_full(uuid,text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.limit_35()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF public.register_full(NEW.session_id, CASE WHEN TG_TABLE_NAME = 'attendance_seats'
       THEN to_jsonb(NEW)->>'student_name' ELSE (to_jsonb(NEW)->>'last_name') || ' ' || (to_jsonb(NEW)->>'first_name') END) THEN
    RAISE EXCEPTION 'LIMITE_35';
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.limit_35() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER limit_35 BEFORE INSERT ON public.attendance_seats FOR EACH ROW EXECUTE FUNCTION public.limit_35();
CREATE TRIGGER limit_35 BEFORE INSERT ON public.session_participants FOR EACH ROW EXECUTE FUNCTION public.limit_35();

CREATE OR REPLACE FUNCTION public.claim_attendance_seat(_session_id uuid, _participant_token uuid, _seat_id text, _student_name text, _confirm_unlisted boolean DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.attendance_rooms; nm text; own uuid; yr text; ck text;
BEGIN
  IF _participant_token IS NULL THEN RAISE EXCEPTION 'INVALID_PARTICIPANT'; END IF;
  SELECT s.owner_id, s.school_year, replace(public.attendance_text_key(s.class_name), ' ', '') INTO own, yr, ck
  FROM public.sessions s WHERE s.id = _session_id AND s.deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'ROOM_CLOSED'; END IF;
  SELECT * INTO r FROM public.attendance_rooms ar WHERE ar.session_id = _session_id FOR UPDATE;
  IF NOT FOUND OR NOT r.published THEN RAISE EXCEPTION 'ROOM_CLOSED'; END IF;
  IF _seat_id IS NULL OR _seat_id !~ '^[SCD][1-5][1-3]$' OR _seat_id = ANY (r.hidden_seats) THEN RAISE EXCEPTION 'INVALID_SEAT'; END IF;
  yr := COALESCE(yr, (SELECT max(school_year) FROM public.students WHERE owner_id = own));
  ck := COALESCE(ck, '');
  nm := upper(regexp_replace(btrim(COALESCE(_student_name, '')), '\s+', ' ', 'g'));
  IF length(nm) = 0 THEN RAISE EXCEPTION 'NAME_REQUIRED'; END IF;
  IF length(nm) > 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = _session_id AND a.participant_token = _participant_token AND a.state = 'presente') THEN
    RAISE EXCEPTION 'ALREADY_SEATED';
  END IF;
  IF _confirm_unlisted IS FALSE AND yr IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.students st WHERE st.owner_id = own AND st.school_year = yr
                 AND (ck = '' OR replace(public.attendance_text_key(st.class_name), ' ', '') = ck))
     AND NOT EXISTS (SELECT 1 FROM public.students st WHERE st.owner_id = own AND st.school_year = yr
                 AND (ck = '' OR replace(public.attendance_text_key(st.class_name), ' ', '') = ck)
                 AND public.attendance_name_key(st.last_name || ' ' || st.first_name) = public.attendance_name_key(nm)) THEN
    RAISE EXCEPTION 'NOT_IN_ROSTER';
  END IF;
  IF public.register_full(_session_id, nm) THEN
    INSERT INTO public.seat_requests(session_id, participant_token, student_name, seat_id, kind)
    VALUES (_session_id, _participant_token, nm, _seat_id, 'limite')
    ON CONFLICT (session_id, participant_token) DO UPDATE SET student_name = nm, seat_id = _seat_id, kind = 'limite', status = 'attesa', created_at = now();
    RETURN 'LIMIT';
  END IF;
  IF EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = _session_id AND a.seat_id = _seat_id AND a.origin = 'qr'
             AND a.participant_token <> _participant_token) THEN
    INSERT INTO public.seat_requests(session_id, participant_token, student_name, seat_id)
    VALUES (_session_id, _participant_token, nm, _seat_id)
    ON CONFLICT (session_id, participant_token) DO UPDATE SET student_name = nm, seat_id = _seat_id, kind = 'banco', status = 'attesa', created_at = now();
    RETURN 'REQUEST';
  END IF;
  PERFORM public.attendance_place(_session_id, _participant_token, nm, _seat_id);
  DELETE FROM public.seat_requests WHERE session_id = _session_id AND participant_token = _participant_token;
  RETURN _seat_id;
END; $$;


CREATE OR REPLACE FUNCTION public.attendance_seat_info(_session_id uuid, _participant_token uuid)
RETURNS TABLE(seat_id text, mine boolean, origin text, state text, request text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.seat_id, a.participant_token = _participant_token, a.origin, a.state, NULL::text
  FROM public.attendance_seats a JOIN public.sessions s ON s.id = a.session_id
  WHERE a.session_id = _session_id AND s.deleted_at IS NULL
  UNION ALL
  SELECT q.seat_id, false, NULL, NULL, CASE WHEN q.status = 'attesa' AND q.kind = 'limite' THEN 'limite' ELSE q.status END
  FROM public.seat_requests q WHERE q.session_id = _session_id AND q.participant_token = _participant_token;
$$;

-- Iscritti mai presentati in nessuna seduta: si possono sostituire.
CREATE FUNCTION public.subentro_candidati(_session_id uuid)
RETURNS TABLE(cf text, nome text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT DISTINCT p.fiscal_code::text, upper(p.last_name || ' ' || p.first_name)
  FROM public.session_participants p JOIN public.sessions s ON s.id = _session_id AND s.owner_id = (select auth.uid())
  WHERE p.session_id IN (SELECT public.course_session_ids(_session_id))
    AND NOT EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id IN (SELECT public.course_session_ids(_session_id))
      AND a.state = 'presente' AND public.attendance_name_key(a.student_name) = public.attendance_name_key(p.last_name || ' ' || p.first_name))
  ORDER BY 2;
$$;

CREATE FUNCTION public.resolve_limit_request(_id uuid, _esce_cf text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE q public.seat_requests; e record; first uuid;
BEGIN
  SELECT x.* INTO q FROM public.seat_requests x JOIN public.sessions s ON s.id = x.session_id
    WHERE x.id = _id AND x.kind = 'limite' AND s.owner_id = (select auth.uid()) FOR UPDATE OF x;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_OWNER'; END IF;
  SELECT c.cf, c.nome INTO e FROM public.subentro_candidati(q.session_id) c WHERE c.cf = _esce_cf LIMIT 1;
  IF e.cf IS NULL THEN RAISE EXCEPTION 'NOT_A_CANDIDATE'; END IF;
  SELECT COALESCE(s.first_session_id, s.id) INTO first FROM public.sessions s WHERE s.id = q.session_id;
  INSERT INTO public.course_registers AS r(first_session_id, data)
  VALUES (first, jsonb_build_object('sostituzioni', jsonb_build_array(jsonb_build_object('esce', jsonb_build_object('cf', e.cf, 'nome', e.nome, 'classe', ''), 'entra', q.student_name))))
  ON CONFLICT (first_session_id) DO UPDATE SET data = jsonb_set(r.data, '{sostituzioni}', COALESCE(r.data->'sostituzioni', '[]') || (EXCLUDED.data->'sostituzioni')), updated_at = now();
  DELETE FROM public.attendance_seats a WHERE a.session_id IN (SELECT public.course_session_ids(q.session_id))
    AND public.attendance_name_key(a.student_name) = public.attendance_name_key(e.nome);
  DELETE FROM public.session_participants p WHERE p.session_id IN (SELECT public.course_session_ids(q.session_id)) AND p.fiscal_code = e.cf;
  PERFORM public.attendance_place(q.session_id, q.participant_token, q.student_name, q.seat_id);
  DELETE FROM public.seat_requests WHERE id = _id;
END; $$;
REVOKE ALL ON FUNCTION public.subentro_candidati(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.resolve_limit_request(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.subentro_candidati(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.resolve_limit_request(uuid,text) TO authenticated, service_role;
COMMIT;
