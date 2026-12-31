-- File: docs/sql/gradimento_importa.sql | 31/12/2026
-- Da eseguire una sola volta nell'editor SQL di Lovable Cloud.
BEGIN;
ALTER TABLE public.satisfaction_responses DROP CONSTRAINT IF EXISTS satisfaction_responses_questions_answer_check;
ALTER TABLE public.satisfaction_responses ADD CONSTRAINT satisfaction_responses_questions_answer_check
  CHECK (questions_answer IN ('si','no','nessuna','non_rilevata'));

CREATE OR REPLACE FUNCTION public.import_satisfaction(_session_id uuid, _rows jsonb)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.sessions; a public.attendance_seats; r jsonb; ans smallint[]; tok uuid; new_id uuid; n int; fatte int := 0;
BEGIN
  SELECT * INTO s FROM public.sessions WHERE id = _session_id AND owner_id = auth.uid() AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
  INSERT INTO public.satisfaction_surveys(session_id, is_open) VALUES (_session_id, false) ON CONFLICT (session_id) DO NOTHING;
  UPDATE public.satisfaction_surveys SET version_id =
    (SELECT max(id) FROM public.test_versions WHERE owner_id = s.owner_id AND kind = 'gradimento')
    WHERE session_id = _session_id AND NOT is_open
      AND NOT EXISTS (SELECT 1 FROM public.satisfaction_responses WHERE session_id = _session_id);
  n := COALESCE(jsonb_array_length(public.satisfaction_paper(_session_id) -> 'domande'), 15);
  FOR r IN SELECT * FROM jsonb_array_elements(_rows) LOOP
    SELECT array_agg(x::smallint ORDER BY i) INTO ans FROM jsonb_array_elements_text(r->'answers') WITH ORDINALITY t(x, i);
    IF cardinality(ans) IS DISTINCT FROM n THEN RAISE EXCEPTION 'INVALID_ANSWERS'; END IF;
    SELECT * INTO a FROM public.attendance_seats WHERE session_id = _session_id AND student_name = r->>'name' LIMIT 1;
    tok := COALESCE(a.participant_token, md5(_session_id::text || lower(r->>'name'))::uuid);
    new_id := NULL;
    INSERT INTO public.satisfaction_responses(session_id, participant_token, answers, reasons, questions_answer)
      VALUES (_session_id, tok, ans, COALESCE(r->'reasons', '{}'), COALESCE(r->>'final', 'non_rilevata'))
      ON CONFLICT (session_id, participant_token) DO NOTHING RETURNING id INTO new_id;
    IF new_id IS NOT NULL THEN
      INSERT INTO public.satisfaction_authors(response_id, session_id, real_author_name, seat_id)
        VALUES (new_id, _session_id, r->>'name', COALESCE(a.seat_id, '-'));
      fatte := fatte + 1;
    END IF;
  END LOOP;
  RETURN fatte;
END $$;
REVOKE ALL ON FUNCTION public.import_satisfaction(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_satisfaction(uuid, jsonb) TO authenticated;
COMMIT;
