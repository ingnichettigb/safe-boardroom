-- Dati anagrafici nel test. Eseguire UNA volta nell'editor SQL, insieme alla pubblicazione del codice.
-- Revisione 02 (23/12/2026): allineato al database. identify_test e accept_identity ripiegano sull'ultimo
-- anno scolastico in anagrafica (accept_identity anche sulla data della sessione, anno da settembre);
-- accept_identity aggiorna anche il nome nel banco (attendance_seats.student_name).
BEGIN;
CREATE TABLE public.test_identities (
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  participant_token uuid NOT NULL,
  last_name text NOT NULL, first_name text NOT NULL, class_name text NOT NULL,
  fiscal_code text NOT NULL DEFAULT '', birth_place text NOT NULL DEFAULT '', birth_date date,
  student_id uuid REFERENCES public.students(id) ON DELETE SET NULL,
  status text NOT NULL CHECK (status IN ('ok','da_controllare')),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, participant_token)
);
REVOKE ALL ON public.test_identities FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.test_identities TO authenticated;
GRANT ALL ON public.test_identities TO service_role;
ALTER TABLE public.test_identities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "test identities owner read" ON public.test_identities FOR SELECT TO authenticated
  USING (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())));
CREATE POLICY "test identities owner delete" ON public.test_identities FOR DELETE TO authenticated
  USING (session_id IN (SELECT id FROM public.sessions WHERE owner_id = (select auth.uid())));

-- confronto senza maiuscole, accenti, spazi e apostrofi
CREATE FUNCTION public.test_norm(t text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT regexp_replace(translate(lower(COALESCE(t,'')), 'àáâäãèéêëìíîïòóôöõùúûüçñćčšž', 'aaaaaeeeeiiiiooooouuuucnccsz'), '[^a-z0-9]', '', 'g');
$$;

CREATE FUNCTION public.test_identified(_session_id uuid, _participant_token uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.test_identities WHERE session_id = _session_id AND participant_token = _participant_token);
$$;

CREATE FUNCTION public.identify_test(_session_id uuid, _participant_token uuid, _last text, _first text, _class text, _cf text, _place text, _date date, _note text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.sessions; p public.students; n int; esito text := 'da_controllare'; nota text := '';
  l text := public.test_norm(_last); f text := public.test_norm(_first); c text := public.test_norm(_class);
  cf text := upper(regexp_replace(COALESCE(_cf,''), '\s', '', 'g'));
BEGIN
  SELECT * INTO s FROM public.sessions WHERE id = _session_id AND deleted_at IS NULL;
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.attendance_seats WHERE session_id = _session_id AND participant_token = _participant_token)
     OR NOT EXISTS (SELECT 1 FROM public.course_tests WHERE session_id = _session_id AND is_open) THEN
    RAISE EXCEPTION 'NOT_ALLOWED';
  END IF;
  IF l = '' OR f = '' OR c = '' OR length(_last) > 80 OR length(_first) > 80 OR length(_class) > 30 OR length(_place) > 80 THEN
    RAISE EXCEPTION 'INVALID_DATA';
  END IF;
  -- già registrato: non si riscrive dal telefono
  SELECT status INTO nota FROM public.test_identities WHERE session_id = _session_id AND participant_token = _participant_token;
  IF FOUND THEN RETURN nota; END IF;
  nota := '';
  s.school_year := COALESCE(s.school_year, (SELECT max(school_year) FROM public.students WHERE owner_id = s.owner_id));

  -- stesso nome (anche invertito) e stessa classe; "doc" vale per ogni classe di concorso
  SELECT count(*) INTO n FROM public.students x
   WHERE x.owner_id = s.owner_id AND x.school_year = s.school_year
     AND ((public.test_norm(x.last_name) = l AND public.test_norm(x.first_name) = f)
       OR (public.test_norm(x.last_name) = f AND public.test_norm(x.first_name) = l))
     AND (public.test_norm(x.class_name) = c OR (c = 'doc' AND public.test_norm(x.class_name) ~ '^[a-z]' AND public.test_norm(x.class_name) NOT IN ('aa','at','cs','dsga','ata')));
  IF n > 0 THEN
    SELECT x.* INTO p FROM public.students x
     WHERE x.owner_id = s.owner_id AND x.school_year = s.school_year
       AND ((public.test_norm(x.last_name) = l AND public.test_norm(x.first_name) = f)
         OR (public.test_norm(x.last_name) = f AND public.test_norm(x.first_name) = l))
       AND (public.test_norm(x.class_name) = c OR (c = 'doc' AND public.test_norm(x.class_name) ~ '^[a-z]' AND public.test_norm(x.class_name) NOT IN ('aa','at','cs','dsga','ata')))
     ORDER BY (public.test_norm(x.last_name) = l) DESC LIMIT 1;
    IF n > 1 THEN nota := 'Più persone con lo stesso nome: verifica';
    ELSIF public.test_norm(p.last_name) <> l THEN nota := 'Cognome e nome scritti invertiti';
    ELSE esito := 'ok';
    END IF;
  ELSE
    IF cf = '' THEN RETURN 'non_trovato'; END IF;
    IF cf !~ '^[A-Z0-9]{16}$' OR _date IS NULL OR btrim(COALESCE(_place,'')) = '' THEN RAISE EXCEPTION 'INVALID_DATA'; END IF;
    SELECT * INTO p FROM public.students x WHERE x.owner_id = s.owner_id AND x.school_year = s.school_year AND x.fiscal_code = cf;
    nota := CASE WHEN p.id IS NULL THEN 'Non presente in anagrafica' ELSE 'Codice fiscale già in anagrafica, nome o classe diversi' END;
    IF COALESCE(_note,'') <> '' THEN nota := nota || ' · ' || left(_note, 200); END IF;
  END IF;

  INSERT INTO public.test_identities(session_id, participant_token, last_name, first_name, class_name, fiscal_code, birth_place, birth_date, student_id, status, note)
  VALUES (_session_id, _participant_token,
    COALESCE(p.last_name, upper(btrim(_last))), COALESCE(p.first_name, upper(btrim(_first))), COALESCE(p.class_name, btrim(_class)),
    COALESCE(p.fiscal_code, cf), COALESCE(p.birth_place, btrim(COALESCE(_place,''))), COALESCE(p.birth_date, _date), p.id, esito, nota);
  RETURN esito;
END; $$;

CREATE FUNCTION public.accept_identity(_session_id uuid, _participant_token uuid, _last text, _first text, _class text, _cf text, _place text, _date date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.sessions; i public.test_identities; sid uuid; cf text := upper(btrim(COALESCE(_cf,'')));
BEGIN
  SELECT * INTO s FROM public.sessions WHERE id = _session_id AND owner_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO i FROM public.test_identities WHERE session_id = _session_id AND participant_token = _participant_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF cf !~ '^[A-Z0-9]{16}$' THEN RAISE EXCEPTION 'INVALID_CF'; END IF;
  s.school_year := COALESCE(s.school_year, (SELECT max(school_year) FROM public.students WHERE owner_id = s.owner_id),
    to_char(s.created_at - interval '8 months', 'YYYY') || '/' || to_char(s.created_at + interval '4 months', 'YYYY'));
  sid := i.student_id;
  IF sid IS NULL THEN
    -- nuovo: si aggiunge in anagrafica; un codice fiscale già presente non viene sovrascritto
    INSERT INTO public.students(owner_id, school_year, class_name, last_name, first_name, fiscal_code, birth_place, birth_date)
    VALUES (s.owner_id, s.school_year, btrim(_class), upper(btrim(_last)), upper(btrim(_first)), cf, NULLIF(btrim(_place),''), _date)
    ON CONFLICT (owner_id, school_year, fiscal_code) DO NOTHING;
    SELECT id INTO sid FROM public.students WHERE owner_id = s.owner_id AND school_year = s.school_year AND fiscal_code = cf;
  END IF;
  UPDATE public.test_identities SET last_name = upper(btrim(_last)), first_name = upper(btrim(_first)), class_name = btrim(_class),
    fiscal_code = cf, birth_place = btrim(COALESCE(_place,'')), birth_date = _date, student_id = sid, status = 'ok'
    WHERE session_id = _session_id AND participant_token = _participant_token;
  UPDATE public.attendance_seats SET student_name = upper(btrim(_last) || ' ' || btrim(_first))
    WHERE session_id = _session_id AND participant_token = _participant_token;
  UPDATE public.course_test_responses SET student_name = upper(btrim(_last) || ' ' || btrim(_first))
    WHERE session_id = _session_id AND participant_token = _participant_token;
END; $$;

-- il test si consegna solo dopo aver inserito i dati; il nome è quello verificato
CREATE FUNCTION public.test_response_identity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  SELECT upper(last_name || ' ' || first_name) INTO NEW.student_name FROM public.test_identities
    WHERE session_id = NEW.session_id AND participant_token = NEW.participant_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_IDENTIFIED'; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER course_test_responses_identity BEFORE INSERT ON public.course_test_responses
  FOR EACH ROW EXECUTE FUNCTION public.test_response_identity();

REVOKE ALL ON FUNCTION public.test_identified(uuid,uuid), public.identify_test(uuid,uuid,text,text,text,text,text,date,text), public.accept_identity(uuid,uuid,text,text,text,text,text,date), public.test_response_identity() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.test_identified(uuid,uuid), public.identify_test(uuid,uuid,text,text,text,text,text,date,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_identity(uuid,uuid,text,text,text,text,text,date) TO authenticated;
COMMIT;
