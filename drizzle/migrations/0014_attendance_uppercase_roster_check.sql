-- Chiave di confronto dei nomi: senza accenti, minuscolo, parole ordinate ("Rossi Mario" = "MARIO ROSSI").
CREATE FUNCTION public.attendance_text_key(_s text)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT btrim(regexp_replace(
    translate(lower(COALESCE(_s, '')), 'àáâãäåèéêëìíîïòóôõöùúûüçñ', 'aaaaaaeeeeiiiiooooouuuucn'),
    '[^a-z0-9]+', ' ', 'g'));
$$;
REVOKE ALL ON FUNCTION public.attendance_text_key(text) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.attendance_name_key(_s text)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT COALESCE(string_agg(t, ' ' ORDER BY t COLLATE "C"), '')
  FROM regexp_split_to_table(public.attendance_text_key(_s), ' ') AS t
  WHERE t <> '';
$$;
REVOKE ALL ON FUNCTION public.attendance_name_key(text) FROM PUBLIC, anon, authenticated;

-- Cognome e nome sempre in maiuscolo, qualunque sia la strada con cui arrivano.
CREATE FUNCTION public.attendance_seats_uppercase_name()
RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.student_name := upper(regexp_replace(btrim(NEW.student_name), '\s+', ' ', 'g'));
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.attendance_seats_uppercase_name() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER attendance_seats_uppercase_name
BEFORE INSERT OR UPDATE OF student_name ON public.attendance_seats
FOR EACH ROW EXECUTE FUNCTION public.attendance_seats_uppercase_name();

UPDATE public.attendance_seats SET student_name = student_name WHERE student_name <> upper(regexp_replace(btrim(student_name), '\s+', ' ', 'g'));
UPDATE public.post_authors SET real_author_name = upper(real_author_name) WHERE real_author_name <> upper(real_author_name);
UPDATE public.post_signatures SET signer_name = upper(signer_name) WHERE signer_name <> upper(signer_name);

-- _confirm_unlisted: NULL = nessun controllo (pagine vecchie), false = controlla l'elenco, true = l'alunno ha confermato di non essere in elenco.
DROP FUNCTION public.claim_attendance_seat(uuid, uuid, text, text);
CREATE FUNCTION public.claim_attendance_seat(_session_id uuid, _participant_token uuid, _seat_id text, _student_name text, _confirm_unlisted boolean DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.attendance_rooms; nm text; own uuid; yr text; ck text;
BEGIN
  IF _participant_token IS NULL THEN RAISE EXCEPTION 'INVALID_PARTICIPANT'; END IF;
  SELECT s.owner_id, s.school_year, replace(public.attendance_text_key(s.class_name), ' ', '') INTO own, yr, ck
  FROM public.sessions s WHERE s.id = _session_id AND s.deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'ROOM_CLOSED'; END IF;
  SELECT * INTO r FROM public.attendance_rooms ar WHERE ar.session_id = _session_id FOR SHARE;
  IF NOT FOUND OR NOT r.published THEN RAISE EXCEPTION 'ROOM_CLOSED'; END IF;
  IF _seat_id IS NULL OR _seat_id !~ '^[SCD][1-5][1-3]$' OR _seat_id = ANY (r.hidden_seats) THEN RAISE EXCEPTION 'INVALID_SEAT'; END IF;
  nm := upper(regexp_replace(btrim(COALESCE(_student_name, '')), '\s+', ' ', 'g'));
  IF length(nm) = 0 THEN RAISE EXCEPTION 'NAME_REQUIRED'; END IF;
  IF length(nm) > 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  IF EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = _session_id AND a.participant_token = _participant_token) THEN
    RAISE EXCEPTION 'ALREADY_SEATED';
  END IF;
  IF _confirm_unlisted IS FALSE AND yr IS NOT NULL AND ck <> ''
     AND EXISTS (SELECT 1 FROM public.students st WHERE st.owner_id = own AND st.school_year = yr
                 AND replace(public.attendance_text_key(st.class_name), ' ', '') = ck)
     AND NOT EXISTS (SELECT 1 FROM public.students st WHERE st.owner_id = own AND st.school_year = yr
                 AND replace(public.attendance_text_key(st.class_name), ' ', '') = ck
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
REVOKE ALL ON FUNCTION public.claim_attendance_seat(uuid, uuid, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_attendance_seat(uuid, uuid, text, text, boolean) TO anon, authenticated, service_role;