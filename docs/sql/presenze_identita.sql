-- ============================================================================
-- File:            presenze_identita.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/presenze_identita.sql  (copia di archivio nel repo)
-- Dove eseguirlo:  editor SQL di Lovable Cloud, dopo test_identita.sql
-- Versione:        1.0
-- Ultima modifica: 23/12/2026
-- Origine:         ricavato dalle definizioni reali del database il 23/12/2026
-- Scopo:           dati anagrafici chiesti alla registrazione della presenza (identify_presence) e scelta del banco con ricerca in tutta l'anagrafica quando il corso non ha classe
-- ============================================================================
BEGIN;
-- Sostituisce la versione della migrazione 0014: stessi argomenti, stessi permessi.
CREATE OR REPLACE FUNCTION public.claim_attendance_seat(_session_id uuid, _participant_token uuid, _seat_id text, _student_name text, _confirm_unlisted boolean DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.attendance_rooms; nm text; own uuid; yr text; ck text;
BEGIN
  IF _participant_token IS NULL THEN RAISE EXCEPTION 'INVALID_PARTICIPANT'; END IF;
  SELECT s.owner_id, s.school_year, replace(public.attendance_text_key(s.class_name), ' ', '') INTO own, yr, ck
  FROM public.sessions s WHERE s.id = _session_id AND s.deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'ROOM_CLOSED'; END IF;
  SELECT * INTO r FROM public.attendance_rooms ar WHERE ar.session_id = _session_id FOR SHARE;
  IF NOT FOUND OR NOT r.published THEN RAISE EXCEPTION 'ROOM_CLOSED'; END IF;
  IF _seat_id IS NULL OR _seat_id !~ '^[SCD][1-5][1-3]$' OR _seat_id = ANY (r.hidden_seats) THEN RAISE EXCEPTION 'INVALID_SEAT'; END IF;
  yr := COALESCE(yr, (SELECT max(school_year) FROM public.students WHERE owner_id = own));
  ck := COALESCE(ck, '');
  nm := upper(regexp_replace(btrim(COALESCE(_student_name, '')), '\s+', ' ', 'g'));
  IF length(nm) = 0 THEN RAISE EXCEPTION 'NAME_REQUIRED'; END IF;
  IF length(nm) > 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = _session_id AND a.participant_token = _participant_token) THEN
    RAISE EXCEPTION 'ALREADY_SEATED';
  END IF;
  -- corso con classe: si cerca nella classe; senza classe: in tutta l'anagrafica dell'anno
  IF _confirm_unlisted IS FALSE AND yr IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.students st WHERE st.owner_id = own AND st.school_year = yr
                 AND (ck = '' OR replace(public.attendance_text_key(st.class_name), ' ', '') = ck))
     AND NOT EXISTS (SELECT 1 FROM public.students st WHERE st.owner_id = own AND st.school_year = yr
                 AND (ck = '' OR replace(public.attendance_text_key(st.class_name), ' ', '') = ck)
                 AND public.attendance_name_key(st.last_name || ' ' || st.first_name) = public.attendance_name_key(nm)) THEN
    RAISE EXCEPTION 'NOT_IN_ROSTER';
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

-- Dal telefono, dopo la scelta del banco: i dati restano "da controllare" finché il formatore non li accetta.
CREATE FUNCTION public.identify_presence(_session_id uuid, _participant_token uuid, _last text, _first text, _class text, _cf text, _place text, _date date, _note text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.sessions; p public.students; cf text := upper(regexp_replace(COALESCE(_cf,''), '\s', '', 'g')); nota text;
BEGIN
  SELECT * INTO s FROM public.sessions WHERE id = _session_id AND deleted_at IS NULL;
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.attendance_seats WHERE session_id = _session_id AND participant_token = _participant_token) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF btrim(COALESCE(_last,'')) = '' OR btrim(COALESCE(_first,'')) = '' OR btrim(COALESCE(_class,'')) = '' OR btrim(COALESCE(_place,'')) = '' OR _date IS NULL
     OR cf !~ '^[A-Z0-9]{16}$' OR length(_last) > 80 OR length(_first) > 80 OR length(_class) > 30 OR length(_place) > 80 THEN
    RAISE EXCEPTION 'INVALID_DATA';
  END IF;
  SELECT * INTO p FROM public.students x WHERE x.owner_id = s.owner_id AND x.fiscal_code = cf
    AND x.school_year = COALESCE(s.school_year, (SELECT max(school_year) FROM public.students WHERE owner_id = s.owner_id));
  nota := CASE WHEN p.id IS NULL THEN 'Non presente in anagrafica' ELSE 'Codice fiscale già in anagrafica: ' || p.last_name || ' ' || p.first_name || ' (' || p.class_name || ')' END;
  IF COALESCE(_note,'') <> '' THEN nota := nota || ' · ' || left(_note, 200); END IF;
  INSERT INTO public.test_identities(session_id, participant_token, last_name, first_name, class_name, fiscal_code, birth_place, birth_date, student_id, status, note)
  VALUES (_session_id, _participant_token, upper(btrim(_last)), upper(btrim(_first)), btrim(_class), cf, btrim(_place), _date, p.id, 'da_controllare', nota)
  ON CONFLICT (session_id, participant_token) DO NOTHING;
END; $$;

REVOKE ALL ON FUNCTION public.identify_presence(uuid,uuid,text,text,text,text,text,date,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.identify_presence(uuid,uuid,text,text,text,text,text,date,text) TO anon, authenticated, service_role;
COMMIT;
