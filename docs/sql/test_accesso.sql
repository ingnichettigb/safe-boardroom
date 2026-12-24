-- ============================================================================
-- File:            test_accesso.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/test_accesso.sql  (copia di archivio nel repo)
-- Dove eseguirlo:  solo su un database nuovo, tutto il file in una volta, una sola volta.
--                  Il database in uso contiene già tutto: NON rieseguirlo lì.
-- Versione:        1.0
-- Ultima modifica: 24/12/2026
-- Origine:         ricavato dalle definizioni reali del database il 24/12/2026
--                  (catalogo PostgreSQL; il corpo delle funzioni è copiato senza modifiche)
-- Richiede:        test.sql, test_identita.sql, partecipanti.sql
-- Scopo:           accesso al test con cognome e nome, conferma dei dati, QR di emergenza e presenza creata dal test
-- Dati:            nessuno. Non contiene domande, risposte esatte, codici o segreti.
-- ============================================================================
BEGIN;

-- 1. QR di emergenza: il codice viene generato dalla Regia, qui nasce vuoto
ALTER TABLE public.course_tests ADD COLUMN emergency_code uuid;

-- 2. Nuovi stati dell'identità: attesa, conferma, da_associare
ALTER TABLE public.test_identities DROP CONSTRAINT test_identities_status_check;
ALTER TABLE public.test_identities ADD CONSTRAINT test_identities_status_check
  CHECK (status IN ('ok', 'da_controllare', 'attesa', 'conferma', 'da_associare'));

-- 3. Posto "fuori mappa" (X + 8 caratteri) per chi entra nel test senza aver scelto un banco
ALTER TABLE public.attendance_seats DROP CONSTRAINT attendance_seats_seat_id_check;
ALTER TABLE public.attendance_seats ADD CONSTRAINT attendance_seats_seat_id_check
  CHECK (seat_id ~ '^([SCD][1-5][1-3]|X[0-9A-F]{8})$');

-- 4. Presenza creata dal test (uso interno)
CREATE OR REPLACE FUNCTION public.test_presence(_session_id uuid, _token uuid, _name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM public.attendance_seats WHERE session_id = _session_id AND participant_token = _token) THEN RETURN; END IF;
  UPDATE public.attendance_seats SET participant_token = _token WHERE id = (
    SELECT a.id FROM public.attendance_seats a WHERE a.session_id = _session_id
      AND public.attendance_name_key(a.student_name) = public.attendance_name_key(_name)
      AND NOT EXISTS (SELECT 1 FROM public.test_identities i WHERE i.session_id = _session_id AND i.participant_token = a.participant_token)
    LIMIT 1);
  IF FOUND THEN RETURN; END IF;
  INSERT INTO public.attendance_seats(session_id, seat_id, participant_token, student_name)
  VALUES (_session_id, 'X' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)), _token, upper(btrim(_name)));
END; $function$;

-- 5. Ingresso nel test dal telefono
CREATE OR REPLACE FUNCTION public.enter_test(_session_id uuid, _participant_token uuid, _last text, _first text, _emergency text DEFAULT ''::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE s public.sessions; t public.course_tests; p public.students; seat public.attendance_seats;
  nm text; a text; b text; ids uuid[]; st text := 'attesa'; nota text := 'Nome non trovato';
BEGIN
  SELECT * INTO s FROM public.sessions WHERE id = _session_id AND deleted_at IS NULL;
  SELECT * INTO t FROM public.course_tests WHERE session_id = _session_id AND is_open;
  IF s.id IS NULL OR t.session_id IS NULL OR _participant_token IS NULL THEN RAISE EXCEPTION 'NOT_ALLOWED'; END IF;
  IF EXISTS (SELECT 1 FROM public.test_identities WHERE session_id = _session_id AND participant_token = _participant_token) THEN
    -- il QR di emergenza sblocca anche un telefono in attesa
    IF t.emergency_code::text = _emergency THEN
      UPDATE public.test_identities SET status = 'da_associare', note = 'Entrato con il QR di emergenza'
        WHERE session_id = _session_id AND participant_token = _participant_token AND status IN ('attesa','da_controllare','conferma')
        RETURNING upper(btrim(last_name || ' ' || first_name)) INTO nm;
      IF FOUND THEN PERFORM public.test_presence(_session_id, _participant_token, nm); END IF;
    END IF;
    RETURN;
  END IF;
  SELECT * INTO seat FROM public.attendance_seats WHERE session_id = _session_id AND participant_token = _participant_token;
  nm := upper(btrim(COALESCE(_last,'') || ' ' || COALESCE(_first,'')));
  IF seat.id IS NOT NULL AND nm = '' THEN nm := seat.student_name; END IF;
  IF nm = '' OR length(nm) > 80 THEN RAISE EXCEPTION 'INVALID_DATA'; END IF;
  a := public.test_norm(nm);
  b := public.test_norm(COALESCE(_first,'') || COALESCE(_last,''));
  s.school_year := COALESCE(s.school_year, (SELECT max(school_year) FROM public.students WHERE owner_id = s.owner_id));

  IF COALESCE(_emergency,'') <> '' THEN
    IF t.emergency_code IS NULL OR t.emergency_code::text <> _emergency THEN RAISE EXCEPTION 'EMERGENCY_CLOSED'; END IF;
    st := 'da_associare'; nota := 'Entrato con il QR di emergenza';
  ELSE
    SELECT array_agg(x.id) INTO ids FROM public.students x WHERE x.owner_id = s.owner_id AND x.school_year = s.school_year
      AND (public.test_norm(x.last_name || x.first_name) IN (a, b) OR public.test_norm(x.first_name || x.last_name) IN (a, b));
    -- omonimi: valgono i partecipanti previsti della sessione
    IF cardinality(ids) > 1 THEN
      SELECT array_agg(x.id) INTO ids FROM public.students x JOIN public.session_participants sp
        ON sp.session_id = _session_id AND sp.fiscal_code = x.fiscal_code WHERE x.id = ANY(ids);
      nota := 'Più persone con lo stesso nome';
    END IF;
    IF cardinality(ids) = 1 THEN
      SELECT * INTO p FROM public.students WHERE id = ids[1];
      IF EXISTS (SELECT 1 FROM public.test_identities WHERE session_id = _session_id AND student_id = p.id) THEN
        nota := 'Già collegato a un altro telefono: ' || p.last_name || ' ' || p.first_name; p := NULL;
      ELSE st := 'ok'; nota := '';
      END IF;
    END IF;
    -- chi ha già il banco parte comunque
    IF st = 'attesa' AND seat.id IS NOT NULL THEN st := 'da_associare'; END IF;
  END IF;

  IF st <> 'attesa' THEN PERFORM public.test_presence(_session_id, _participant_token, nm); END IF;
  INSERT INTO public.test_identities(session_id, participant_token, last_name, first_name, class_name, fiscal_code, birth_place, birth_date, student_id, status, note)
  VALUES (_session_id, _participant_token,
    COALESCE(p.last_name, upper(btrim(COALESCE(NULLIF(_last,''), nm)))), COALESCE(p.first_name, upper(btrim(COALESCE(_first,'')))),
    COALESCE(p.class_name,''), COALESCE(p.fiscal_code,''), COALESCE(p.birth_place,''), p.birth_date, p.id, st, nota);
END; $function$;

-- 6. Cosa deve mostrare il telefono
CREATE OR REPLACE FUNCTION public.test_access(_session_id uuid, _participant_token uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE WHEN status = 'conferma' THEN jsonb_build_object('status', status, 'last_name', last_name, 'first_name', first_name,
      'fiscal_code', fiscal_code, 'birth_date', birth_date, 'birth_place', birth_place)
    ELSE jsonb_build_object('status', status) END
  FROM public.test_identities WHERE session_id = _session_id AND participant_token = _participant_token;
$function$;

-- 7. L'alunno conferma o segnala un errore nei propri dati
CREATE OR REPLACE FUNCTION public.confirm_identity(_session_id uuid, _participant_token uuid, _ok boolean)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  UPDATE public.test_identities SET status = CASE WHEN _ok THEN 'ok' ELSE 'attesa' END,
    note = CASE WHEN _ok THEN '' ELSE 'L''alunno segnala un errore nei dati' END
  WHERE session_id = _session_id AND participant_token = _participant_token AND status = 'conferma';
$function$;

-- 8. Il formatore associa il telefono a una persona dell'anagrafica
CREATE OR REPLACE FUNCTION public.associate_identity(_session_id uuid, _participant_token uuid, _student uuid, _last text, _first text, _class text, _cf text, _place text, _date date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE s public.sessions; i public.test_identities; sid uuid := _student; cf text := upper(btrim(COALESCE(_cf,'')));
  nm text := upper(btrim(_last) || ' ' || btrim(_first));
BEGIN
  SELECT * INTO s FROM public.sessions WHERE id = _session_id AND owner_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO i FROM public.test_identities WHERE session_id = _session_id AND participant_token = _participant_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  IF cf !~ '^[A-Z0-9]{16}$' THEN RAISE EXCEPTION 'INVALID_CF'; END IF;
  IF btrim(COALESCE(_last,'')) = '' OR btrim(COALESCE(_first,'')) = '' OR btrim(COALESCE(_class,'')) = '' OR btrim(COALESCE(_place,'')) = '' OR _date IS NULL THEN
    RAISE EXCEPTION 'INVALID_DATA';
  END IF;
  s.school_year := COALESCE(s.school_year, (SELECT max(school_year) FROM public.students WHERE owner_id = s.owner_id),
    to_char(s.created_at - interval '8 months', 'YYYY') || '/' || to_char(s.created_at + interval '4 months', 'YYYY'));
  sid := COALESCE(sid, (SELECT id FROM public.students WHERE owner_id = s.owner_id AND school_year = s.school_year AND fiscal_code = cf));
  IF EXISTS (SELECT 1 FROM public.test_identities WHERE session_id = _session_id AND student_id = sid AND participant_token <> _participant_token) THEN
    RAISE EXCEPTION 'ALREADY_LINKED';
  END IF;
  IF sid IS NULL THEN
    INSERT INTO public.students(owner_id, school_year, class_name, last_name, first_name, fiscal_code, birth_place, birth_date)
    VALUES (s.owner_id, s.school_year, btrim(_class), upper(btrim(_last)), upper(btrim(_first)), cf, btrim(_place), _date) RETURNING id INTO sid;
  ELSE
    UPDATE public.students SET class_name = btrim(_class), last_name = upper(btrim(_last)), first_name = upper(btrim(_first)),
      fiscal_code = cf, birth_place = btrim(_place), birth_date = _date WHERE id = sid AND owner_id = s.owner_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  END IF;
  PERFORM public.test_presence(_session_id, _participant_token, nm);
  UPDATE public.test_identities SET last_name = upper(btrim(_last)), first_name = upper(btrim(_first)), class_name = btrim(_class),
    fiscal_code = cf, birth_place = btrim(_place), birth_date = _date, student_id = sid, note = '',
    status = CASE WHEN i.status IN ('attesa','da_controllare') AND NOT EXISTS (SELECT 1 FROM public.course_test_responses r
      WHERE r.session_id = _session_id AND r.participant_token = _participant_token) THEN 'conferma' ELSE 'ok' END
    WHERE session_id = _session_id AND participant_token = _participant_token;
  UPDATE public.attendance_seats SET student_name = nm WHERE session_id = _session_id AND participant_token = _participant_token;
  UPDATE public.course_test_responses SET student_name = nm WHERE session_id = _session_id AND participant_token = _participant_token;
END; $function$;

-- 9. La scheda prende il nome dall'identità: ora vale anche "da_associare" (sostituisce quella di test_identita.sql)
CREATE OR REPLACE FUNCTION public.test_response_identity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  SELECT upper(btrim(last_name || ' ' || first_name)) INTO NEW.student_name FROM public.test_identities
    WHERE session_id = NEW.session_id AND participant_token = NEW.participant_token AND status IN ('ok','da_associare');
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_IDENTIFIED'; END IF;
  RETURN NEW;
END; $function$;

-- 10. Permessi delle funzioni
REVOKE ALL ON FUNCTION public.test_presence(uuid, uuid, text),
  public.enter_test(uuid, uuid, text, text, text),
  public.test_access(uuid, uuid),
  public.confirm_identity(uuid, uuid, boolean),
  public.associate_identity(uuid, uuid, uuid, text, text, text, text, text, date)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enter_test(uuid, uuid, text, text, text),
  public.test_access(uuid, uuid),
  public.confirm_identity(uuid, uuid, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.associate_identity(uuid, uuid, uuid, text, text, text, text, text, date) TO authenticated;
-- test_presence e test_response_identity restano senza permessi per anon e authenticated.

COMMIT;
