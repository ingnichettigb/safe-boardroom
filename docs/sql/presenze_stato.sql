-- ============================================================================
-- File:            presenze_stato.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/presenze_stato.sql
-- Dove eseguirlo:  editor SQL di Lovable Cloud, dopo presenze_identita.sql
-- Versione:        1.0
-- Ultima modifica: 24/12/2026
-- Scopo:           stato presente/assente/attesa, origine regia/qr, cambio banco da QR con richiesta alla regia
-- ============================================================================
BEGIN;
ALTER TABLE public.attendance_seats
  ADD COLUMN state text NOT NULL DEFAULT 'presente' CHECK (state IN ('presente','assente','attesa')),
  ADD COLUMN origin text NOT NULL DEFAULT 'regia' CHECK (origin IN ('regia','qr'));
-- Righe esistenti: la regia salva sempre la classe, il telefono no.
UPDATE public.attendance_seats SET origin = 'qr' WHERE student_class IS NULL;

CREATE TABLE public.seat_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  participant_token uuid NOT NULL,
  student_name text NOT NULL,
  seat_id text NOT NULL CHECK (seat_id ~ '^[SCD][1-5][1-3]$'),
  status text NOT NULL DEFAULT 'attesa' CHECK (status IN ('attesa','rifiutata')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, participant_token)
);
REVOKE ALL ON public.seat_requests FROM anon, authenticated;
GRANT SELECT ON public.seat_requests TO authenticated;
GRANT ALL ON public.seat_requests TO service_role;
ALTER TABLE public.seat_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seat requests owner read" ON public.seat_requests FOR SELECT TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));

-- Mette l'alunno nel banco (uso interno). Chi lo occupava va nel banco lasciato, o nel primo libero.
CREATE FUNCTION public.attendance_place(_sid uuid, _token uuid, _name text, _seat text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me public.attendance_seats; occ public.attendance_seats; free text; hidden text[];
BEGIN
  SELECT * INTO me FROM public.attendance_seats WHERE session_id = _sid AND participant_token = _token;
  IF me.id IS NULL THEN
    -- inserito dalla regia con lo stesso nome (uno solo: con due omonimi non si unisce nulla)
    SELECT * INTO me FROM public.attendance_seats a WHERE a.session_id = _sid AND a.origin = 'regia'
      AND public.attendance_name_key(a.student_name) = public.attendance_name_key(_name)
      AND (SELECT count(*) FROM public.attendance_seats b WHERE b.session_id = _sid AND b.origin = 'regia'
           AND public.attendance_name_key(b.student_name) = public.attendance_name_key(_name)) = 1;
  END IF;
  SELECT * INTO occ FROM public.attendance_seats a WHERE a.session_id = _sid AND a.seat_id = _seat AND a.id IS DISTINCT FROM me.id;
  IF me.id IS NOT NULL THEN
    UPDATE public.attendance_seats a SET
      seat_id = CASE WHEN a.id = me.id THEN _seat ELSE me.seat_id END,
      participant_token = CASE WHEN a.id = me.id THEN _token ELSE a.participant_token END,
      origin = CASE WHEN a.id = me.id THEN 'qr' ELSE a.origin END,
      created_at = CASE WHEN a.id = me.id AND a.state <> 'presente' THEN now() ELSE a.created_at END,
      state = CASE WHEN a.id = me.id THEN 'presente' ELSE a.state END
    WHERE a.id = me.id OR a.id = occ.id;
    RETURN;
  END IF;
  IF occ.id IS NOT NULL THEN
    SELECT ar.hidden_seats INTO hidden FROM public.attendance_rooms ar WHERE ar.session_id = _sid;
    SELECT b || r || c INTO free
    FROM generate_series(1,5) r, unnest(ARRAY['S','C','D']) WITH ORDINALITY AS t(b,n), generate_series(1,3) c
    WHERE NOT (b || r || c) = ANY (COALESCE(hidden, '{}'))
      AND NOT EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = _sid AND a.seat_id = b || r || c)
    ORDER BY r, n, c LIMIT 1;
    IF free IS NULL THEN RAISE EXCEPTION 'SEAT_TAKEN'; END IF;
    UPDATE public.attendance_seats SET seat_id = free WHERE id = occ.id;
  END IF;
  INSERT INTO public.attendance_seats(session_id, seat_id, participant_token, student_name, origin)
  VALUES (_sid, _seat, _token, _name, 'qr');
END; $$;
REVOKE ALL ON FUNCTION public.attendance_place(uuid,uuid,text,text) FROM PUBLIC, anon, authenticated;

-- Stessi argomenti di prima. Restituisce il banco, oppure 'REQUEST' se serve l'ok della regia.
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
  IF EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = _session_id AND a.seat_id = _seat_id AND a.origin = 'qr'
             AND a.participant_token <> _participant_token) THEN
    INSERT INTO public.seat_requests(session_id, participant_token, student_name, seat_id)
    VALUES (_session_id, _participant_token, nm, _seat_id)
    ON CONFLICT (session_id, participant_token) DO UPDATE SET student_name = nm, seat_id = _seat_id, status = 'attesa', created_at = now();
    RETURN 'REQUEST';
  END IF;
  PERFORM public.attendance_place(_session_id, _participant_token, nm, _seat_id);
  DELETE FROM public.seat_requests WHERE session_id = _session_id AND participant_token = _participant_token;
  RETURN _seat_id;
END; $$;

CREATE FUNCTION public.resolve_seat_request(_id uuid, _accept boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE q public.seat_requests;
BEGIN
  SELECT x.* INTO q FROM public.seat_requests x JOIN public.sessions s ON s.id = x.session_id
    WHERE x.id = _id AND s.owner_id = (select auth.uid()) FOR UPDATE OF x;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_OWNER'; END IF;
  IF NOT _accept THEN UPDATE public.seat_requests SET status = 'rifiutata' WHERE id = _id; RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.attendance_rooms ar WHERE ar.session_id = q.session_id AND q.seat_id = ANY (ar.hidden_seats)) THEN
    RAISE EXCEPTION 'INVALID_SEAT';
  END IF;
  PERFORM public.attendance_place(q.session_id, q.participant_token, q.student_name, q.seat_id);
  DELETE FROM public.seat_requests WHERE id = _id;
END; $$;
REVOKE ALL ON FUNCTION public.resolve_seat_request(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_seat_request(uuid,boolean) TO authenticated, service_role;

-- Per il telefono: banchi occupati, senza nomi.
CREATE FUNCTION public.attendance_seat_info(_session_id uuid, _participant_token uuid)
RETURNS TABLE(seat_id text, mine boolean, origin text, state text, request text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.seat_id, a.participant_token = _participant_token, a.origin, a.state, NULL::text
  FROM public.attendance_seats a JOIN public.sessions s ON s.id = a.session_id
  WHERE a.session_id = _session_id AND s.deleted_at IS NULL
  UNION ALL
  SELECT q.seat_id, false, NULL, NULL, q.status FROM public.seat_requests q
  WHERE q.session_id = _session_id AND q.participant_token = _participant_token;
$$;
REVOKE ALL ON FUNCTION public.attendance_seat_info(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.attendance_seat_info(uuid,uuid) TO anon, authenticated, service_role;

-- Lo schermo del QR conta solo i presenti.
CREATE OR REPLACE FUNCTION public.attendance_seat_status(_session_id uuid, _participant_token uuid)
RETURNS TABLE(seat_id text, mine boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT a.seat_id, COALESCE(a.participant_token = _participant_token, false)
  FROM public.attendance_seats a JOIN public.sessions s ON s.id = a.session_id
  WHERE a.session_id = _session_id AND s.deleted_at IS NULL AND a.state = 'presente';
$$;

-- Test e gradimento: li invia solo chi è presente.
CREATE FUNCTION public.require_presence()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = NEW.session_id
             AND a.participant_token = NEW.participant_token AND a.state <> 'presente') THEN
    RAISE EXCEPTION 'NOT_SEATED';
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.require_presence() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER require_presence BEFORE INSERT ON public.course_test_responses FOR EACH ROW EXECUTE FUNCTION public.require_presence();
CREATE TRIGGER require_presence BEFORE INSERT ON public.satisfaction_responses FOR EACH ROW EXECUTE FUNCTION public.require_presence();
COMMIT;
