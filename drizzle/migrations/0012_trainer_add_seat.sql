-- 0012: il formatore aggiunge un alunno a un banco vuoto (Presenze) e ogni alunno ha la sua classe.
ALTER TABLE public.attendance_seats ADD COLUMN IF NOT EXISTS student_class text;
ALTER TABLE public.attendance_seats ADD CONSTRAINT attendance_seats_class_len CHECK (student_class IS NULL OR length(student_class) <= 20);

-- Solo il proprietario della sessione; funziona anche a presenze chiuse. Il token del partecipante è generato qui.
CREATE FUNCTION public.trainer_add_attendance_seat(_session_id uuid, _seat_id text, _student_name text, _student_class text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.attendance_rooms; nm text; cl text; room_found boolean;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = _session_id AND s.owner_id = (select auth.uid()) AND s.deleted_at IS NULL) THEN
    RAISE EXCEPTION 'NOT_OWNER';
  END IF;
  SELECT * INTO r FROM public.attendance_rooms ar WHERE ar.session_id = _session_id;
  room_found := FOUND;
  IF _seat_id IS NULL OR _seat_id !~ '^[SCD][1-5][1-3]$' OR (room_found AND _seat_id = ANY (r.hidden_seats)) THEN RAISE EXCEPTION 'INVALID_SEAT'; END IF;
  nm := btrim(COALESCE(_student_name, ''));
  IF length(nm) = 0 THEN RAISE EXCEPTION 'NAME_REQUIRED'; END IF;
  IF length(nm) > 80 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  cl := NULLIF(btrim(COALESCE(_student_class, '')), '');
  IF cl IS NOT NULL AND length(cl) > 20 THEN RAISE EXCEPTION 'INVALID_CLASS'; END IF;
  BEGIN
    INSERT INTO public.attendance_seats(session_id, seat_id, participant_token, student_name, student_class)
    VALUES (_session_id, _seat_id, gen_random_uuid(), nm, cl);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'SEAT_TAKEN';
  END;
  RETURN _seat_id;
END; $$;
REVOKE ALL ON FUNCTION public.trainer_add_attendance_seat(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trainer_add_attendance_seat(uuid, text, text, text) TO authenticated, service_role;
