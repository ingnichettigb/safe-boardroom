-- ============================================================================
-- File:            test_cartaceo.sql
-- Percorso:        docs/sql/test_cartaceo.sql
-- Ultima modifica: 28/12/2026
-- Progetto:        SafeBoard (ingnichettigb/safe-boardroom)
-- Scopo:           inserimento del test fatto su carta (fase 1: a mano)
-- Dove:            anche sul database in uso, PRIMA del push del codice
-- ============================================================================
BEGIN;
CREATE OR REPLACE FUNCTION public.submit_paper_manual(_session_id uuid, _participant_token uuid, _kind text,
  _version bigint, _answers smallint[], _cf text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE s public.sessions; t public.course_tests; a public.attendance_seats; v public.test_versions;
  p public.students; st text; vid bigint; k smallint[]; ids int[]; esiti boolean[] := '{}'; punti int := 0; giusta smallint;
BEGIN
  SELECT * INTO s FROM public.sessions WHERE id = _session_id AND owner_id = auth.uid() AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT * INTO a FROM public.attendance_seats WHERE session_id = _session_id AND participant_token = _participant_token
    AND COALESCE(state, 'presente') = 'presente';
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_SEATED'; END IF;

  -- Versione: quella del test; se mai fissata e test chiuso, l'ultima pubblicata (come il foglio in bianco).
  SELECT * INTO t FROM public.course_tests WHERE session_id = _session_id;
  IF t.kind = _kind THEN vid := t.version_id; END IF;
  IF vid IS NULL AND NOT (COALESCE(t.is_open, false) AND t.kind = _kind) THEN
    SELECT max(id) INTO vid FROM public.test_versions WHERE owner_id = s.owner_id AND kind = _kind;
  END IF;
  IF vid IS DISTINCT FROM _version THEN RAISE EXCEPTION 'VERSION_CHANGED'; END IF;
  IF vid IS NULL THEN
    SELECT correct INTO k FROM public.course_test_keys WHERE kind = _kind;
  ELSE
    SELECT * INTO v FROM public.test_versions WHERE id = vid;
    IF v.draw < cardinality(v.correct) THEN RAISE EXCEPTION 'PARTIAL_DRAW'; END IF;
    k := v.correct;
    ids := public.test_draw(vid, _participant_token);
  END IF;
  IF k IS NULL OR _answers IS NULL OR cardinality(_answers) <> cardinality(k) THEN RAISE EXCEPTION 'INVALID_ANSWERS'; END IF;
  FOR i IN 1..cardinality(k) LOOP
    IF _answers[i] IS NULL OR _answers[i] NOT BETWEEN 0 AND 4 THEN RAISE EXCEPTION 'INVALID_ANSWERS'; END IF;
    giusta := CASE WHEN ids IS NULL THEN k[i] ELSE k[ids[i] + 1] END;
    esiti := esiti || (_answers[i] = giusta);
    IF _answers[i] = giusta THEN punti := punti + 1; END IF;
  END LOOP;

  -- Identita': si crea se manca; una ancora da controllare non viene forzata.
  SELECT status INTO st FROM public.test_identities WHERE session_id = _session_id AND participant_token = _participant_token;
  IF NOT FOUND THEN
    SELECT * INTO p FROM public.students WHERE owner_id = s.owner_id AND fiscal_code = upper(_cf)
      ORDER BY school_year DESC LIMIT 1;
    INSERT INTO public.test_identities(session_id, participant_token, last_name, first_name, class_name, fiscal_code,
      birth_place, birth_date, student_id, status, note)
    VALUES (_session_id, _participant_token, COALESCE(p.last_name, a.student_name), COALESCE(p.first_name, ''),
      COALESCE(p.class_name, a.student_class, s.class_name, ''), COALESCE(p.fiscal_code, ''),
      COALESCE(p.birth_place, ''), p.birth_date, p.id, 'ok', 'Test su carta');
  ELSIF st NOT IN ('ok', 'da_associare') THEN
    RAISE EXCEPTION 'IDENTITY_PENDING';
  END IF;

  INSERT INTO public.course_test_responses(session_id, participant_token, kind, answers, correct, score,
    student_name, seat_id, version_id, question_ids)
  VALUES (_session_id, _participant_token, _kind, _answers, esiti, punti, a.student_name, a.seat_id, vid, ids);
END $$;
REVOKE ALL ON FUNCTION public.submit_paper_manual(uuid, uuid, text, bigint, smallint[], text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_paper_manual(uuid, uuid, text, bigint, smallint[], text) TO authenticated;
COMMIT;

-- Controllo: deve restituire una riga con anon = false, formatore = true
SELECT proname, has_function_privilege('anon', oid, 'execute') AS anon,
       has_function_privilege('authenticated', oid, 'execute') AS formatore
FROM pg_proc WHERE proname = 'submit_paper_manual';
