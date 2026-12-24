-- ============================================================================
-- File:            gradimento_gestione.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/gradimento_gestione.sql  (copia di archivio nel repo)
-- Dove eseguirlo:  solo su un database nuovo, tutto il file in una volta, una sola volta.
--                  Il database in uso contiene già tutto: NON rieseguirlo lì.
-- Versione:        1.0
-- Ultima modifica: 24/12/2026
-- Origine:         ricavato dalle definizioni reali del database il 24/12/2026
--                  (catalogo PostgreSQL; il corpo delle funzioni è copiato senza modifiche)
-- Richiede:        gradimento.sql, test_gestione.sql
-- Scopo:           domande del gradimento modificabili: versione usata dalla seduta, foglio, pubblicazione e invio con numero di domande variabile
-- Dati:            nessuno. Non contiene domande, risposte esatte, codici o segreti.
-- ============================================================================
BEGIN;

-- 1. Versione delle domande usata dalla seduta
ALTER TABLE public.satisfaction_surveys ADD COLUMN version_id bigint REFERENCES public.test_versions(id);

-- 2. Il numero delle domande non è più fisso a 15
ALTER TABLE public.satisfaction_responses DROP CONSTRAINT satisfaction_responses_answers_check;
ALTER TABLE public.satisfaction_responses ADD CONSTRAINT satisfaction_responses_answers_check
  CHECK (array_length(answers, 1) >= 1 AND answers <@ ARRAY[1,2,3,4]::smallint[]);

-- 3. Foglio del gradimento per il telefono
CREATE OR REPLACE FUNCTION public.satisfaction_paper(_session_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT v.questions FROM public.satisfaction_surveys s JOIN public.test_versions v ON v.id = s.version_id WHERE s.session_id = _session_id;
$function$;

-- 4. Pubblicazione di una nuova versione (solo formatore)
CREATE OR REPLACE FUNCTION public.publish_survey()
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE d jsonb; qs jsonb; v bigint;
BEGIN
  SELECT draft INTO d FROM public.test_bank WHERE owner_id = auth.uid() AND kind = 'gradimento';
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_DRAFT'; END IF;
  SELECT jsonb_agg(q - 'attiva' ORDER BY n) INTO qs FROM jsonb_array_elements(d->'domande') WITH ORDINALITY x(q, n)
    WHERE COALESCE((q->>'attiva')::boolean, true);
  IF qs IS NULL OR btrim(COALESCE(d->>'finale','')) = ''
     OR EXISTS (SELECT 1 FROM jsonb_array_elements(qs) q WHERE btrim(COALESCE(q->>'titolo','')) = '' OR btrim(COALESCE(q->>'testo','')) = '' OR btrim(COALESCE(q->>'massimo','')) = '')
     OR btrim(COALESCE(d->'risposte'->>'si','')) = '' OR btrim(COALESCE(d->'risposte'->>'no','')) = '' OR btrim(COALESCE(d->'risposte'->>'nessuna','')) = '' THEN
    RAISE EXCEPTION 'INVALID_QUESTION';
  END IF;
  INSERT INTO public.test_versions(owner_id, kind, questions, correct)
  VALUES (auth.uid(), 'gradimento', jsonb_build_object('domande', qs, 'finale', d->>'finale', 'risposte', d->'risposte'), '{}') RETURNING id INTO v;
  RETURN v;
END; $function$;

-- 5. Invio: il numero di risposte segue il foglio pubblicato (sostituisce quella di gradimento.sql)
CREATE OR REPLACE FUNCTION public.submit_satisfaction(_session_id uuid, _participant_token uuid, _answers smallint[], _reasons jsonb, _questions_answer text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a public.attendance_seats; clean jsonb := '{}'; txt text; new_id uuid; n int;
BEGIN
  PERFORM 1 FROM public.satisfaction_surveys v JOIN public.sessions s ON s.id = v.session_id
    WHERE v.session_id = _session_id AND v.is_open AND s.deleted_at IS NULL FOR SHARE OF v;
  IF NOT FOUND THEN RAISE EXCEPTION 'SURVEY_CLOSED'; END IF;
  SELECT * INTO a FROM public.attendance_seats x WHERE x.session_id = _session_id AND x.participant_token = _participant_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_SEATED'; END IF;
  IF EXISTS (SELECT 1 FROM public.satisfaction_responses r WHERE r.session_id = _session_id AND r.participant_token = _participant_token) THEN
    RAISE EXCEPTION 'ALREADY_SENT';
  END IF;
  n := COALESCE(jsonb_array_length(public.satisfaction_paper(_session_id) -> 'domande'), 15);
  IF _answers IS NULL OR array_ndims(_answers) <> 1 OR array_lower(_answers, 1) <> 1 OR array_length(_answers, 1) <> n THEN
    RAISE EXCEPTION 'INVALID_ANSWERS';
  END IF;
  FOR i IN 1..n LOOP
    IF _answers[i] IS NULL OR _answers[i] NOT BETWEEN 1 AND 4 THEN RAISE EXCEPTION 'MISSING_ANSWER:%', i; END IF;
    IF _answers[i] <= 2 THEN
      txt := btrim(COALESCE(_reasons ->> i::text, ''), E' \t\r\n');
      IF txt = '' THEN RAISE EXCEPTION 'MISSING_REASON:%', i; END IF;
      IF length(txt) > 500 THEN RAISE EXCEPTION 'REASON_TOO_LONG:%', i; END IF;
      clean := clean || jsonb_build_object(i::text, txt);
    END IF;
  END LOOP;
  IF _questions_answer IS NULL OR _questions_answer NOT IN ('si','no','nessuna') THEN RAISE EXCEPTION 'MISSING_FINAL'; END IF;
  BEGIN
    INSERT INTO public.satisfaction_responses(session_id, participant_token, answers, reasons, questions_answer)
    VALUES (_session_id, _participant_token, _answers, clean, _questions_answer) RETURNING id INTO new_id;
  EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'ALREADY_SENT';
  END;
  INSERT INTO public.satisfaction_authors(response_id, session_id, real_author_name, seat_id)
  VALUES (new_id, _session_id, a.student_name, a.seat_id);
END; $function$;

-- 6. All'apertura il gradimento prende l'ultima versione pubblicata
CREATE OR REPLACE FUNCTION public.satisfaction_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT NEW.is_open OR EXISTS (SELECT 1 FROM public.satisfaction_responses WHERE session_id = NEW.session_id) THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.is_open THEN RETURN NEW; END IF;
  END IF;
  SELECT max(v.id) INTO NEW.version_id FROM public.test_versions v JOIN public.sessions s ON s.owner_id = v.owner_id
    WHERE s.id = NEW.session_id AND v.kind = 'gradimento';
  RETURN NEW;
END; $function$;
CREATE TRIGGER satisfaction_version BEFORE INSERT OR UPDATE ON public.satisfaction_surveys
  FOR EACH ROW EXECUTE FUNCTION public.satisfaction_version();

-- 7. Permessi delle funzioni (submit_satisfaction mantiene quelli di gradimento.sql)
REVOKE ALL ON FUNCTION public.satisfaction_paper(uuid), public.publish_survey(), public.satisfaction_version()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.satisfaction_paper(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.publish_survey() TO authenticated;
-- satisfaction_version resta senza permessi per anon e authenticated.

COMMIT;
