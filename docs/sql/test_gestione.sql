-- ============================================================================
-- File:            test_gestione.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/test_gestione.sql  (copia di archivio nel repo)
-- Dove eseguirlo:  solo su un database nuovo, tutto il file in una volta, una sola volta.
--                  Il database in uso contiene già tutto: NON rieseguirlo lì.
-- Versione:        1.0
-- Ultima modifica: 24/12/2026
-- Origine:         ricavato dalle definizioni reali del database il 24/12/2026
--                  (catalogo PostgreSQL; il corpo delle funzioni è copiato senza modifiche)
-- Richiede:        test.sql, test_identita.sql, test_accesso.sql
-- Scopo:           domande del test modificabili: bozza (test_bank), versioni pubblicate (test_versions), estrazione delle domande, foglio e invio
-- Dati:            nessuno. Non contiene domande, risposte esatte, codici o segreti.
-- ============================================================================
BEGIN;

-- 1. Bozza delle domande, una riga per formatore e tipo di test (anche "gradimento")
CREATE TABLE public.test_bank (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  kind text NOT NULL,
  draft jsonb NOT NULL,
  draw integer,
  PRIMARY KEY (owner_id, kind)
);

-- 2. Versioni pubblicate: non si modificano più
CREATE TABLE public.test_versions (
  id bigserial PRIMARY KEY,
  owner_id uuid NOT NULL,
  kind text NOT NULL,
  questions jsonb NOT NULL,
  correct smallint[] NOT NULL,
  draw integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Permessi: solo il formatore proprietario; gli alunni passano dalle funzioni.
--    Sulla sequenza test_versions_id_seq restano i permessi predefiniti, come nel database in uso.
REVOKE ALL ON public.test_bank, public.test_versions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.test_bank TO authenticated;
GRANT SELECT ON public.test_versions TO authenticated;
GRANT ALL ON public.test_bank, public.test_versions TO service_role;

ALTER TABLE public.test_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY bank_owner ON public.test_bank FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY versions_owner ON public.test_versions FOR SELECT TO authenticated
  USING (owner_id = auth.uid());

-- 4. Versione usata dal test e dalla singola scheda
ALTER TABLE public.course_tests ADD COLUMN version_id bigint REFERENCES public.test_versions(id);
ALTER TABLE public.course_test_responses ADD COLUMN version_id bigint REFERENCES public.test_versions(id);
ALTER TABLE public.course_test_responses ADD COLUMN question_ids integer[];

-- 5. Una scheda per alunno e per tipo di test (prima: una per alunno)
ALTER TABLE public.course_test_responses DROP CONSTRAINT course_test_responses_session_id_participant_token_key;
ALTER TABLE public.course_test_responses ADD CONSTRAINT course_test_responses_uno_per_test
  UNIQUE (session_id, participant_token, kind);

-- 6. "Già inviato" vale per il tipo di test aperto (sostituisce quella di test.sql)
CREATE OR REPLACE FUNCTION public.test_status(_session_id uuid, _participant_token uuid)
 RETURNS TABLE(kind text, is_open boolean, shuffle boolean, timer_ends_at timestamp with time zone, server_now timestamp with time zone, seated boolean, already_sent boolean)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT t.kind, COALESCE(t.is_open, false), COALESCE(t.shuffle, false), t.timer_ends_at, clock_timestamp(),
    EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = s.id AND a.participant_token = _participant_token),
    EXISTS (SELECT 1 FROM public.course_test_responses r WHERE r.session_id = s.id AND r.participant_token = _participant_token AND r.kind = t.kind)
  FROM public.sessions s LEFT JOIN public.course_tests t ON t.session_id = s.id
  WHERE s.id = _session_id AND s.deleted_at IS NULL;
$function$;

-- 7. Chiave delle domande di serie, per preparare la prima bozza (solo formatore)
CREATE OR REPLACE FUNCTION public.get_test_key(_kind text)
 RETURNS smallint[]
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT correct FROM public.course_test_keys WHERE kind = _kind AND EXISTS (SELECT 1 FROM public.sessions WHERE owner_id = auth.uid());
$function$;

-- 8. Pubblicazione di una nuova versione (solo formatore)
CREATE OR REPLACE FUNCTION public.publish_test(_kind text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE b public.test_bank; q jsonb; qs jsonb := '[]'; ks smallint[] := '{}'; v bigint;
BEGIN
  SELECT * INTO b FROM public.test_bank WHERE owner_id = auth.uid() AND kind = _kind;
  IF NOT FOUND THEN RAISE EXCEPTION 'NO_DRAFT'; END IF;
  FOR q IN SELECT * FROM jsonb_array_elements(b.draft) LOOP
    CONTINUE WHEN NOT COALESCE((q->>'attiva')::boolean, true);
    IF btrim(COALESCE(q->>'testo','')) = '' OR jsonb_array_length(q->'opzioni') NOT BETWEEN 2 AND 4
       OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(q->'opzioni') o WHERE btrim(o) = '')
       OR COALESCE((q->>'esatta')::int, 0) NOT BETWEEN 1 AND jsonb_array_length(q->'opzioni') THEN
      RAISE EXCEPTION 'INVALID_QUESTION';
    END IF;
    qs := qs || jsonb_build_array(jsonb_build_object('testo', q->>'testo', 'opzioni', q->'opzioni'));
    ks := ks || (q->>'esatta')::smallint;
  END LOOP;
  IF cardinality(ks) = 0 OR b.draw < 1 OR b.draw > cardinality(ks) THEN RAISE EXCEPTION 'INVALID_COUNT'; END IF;
  INSERT INTO public.test_versions(owner_id, kind, questions, correct, draw) VALUES (auth.uid(), _kind, qs, ks, b.draw) RETURNING id INTO v;
  RETURN v;
END; $function$;

-- 9. Domande estratte per un telefono (uso interno)
CREATE OR REPLACE FUNCTION public.test_draw(_version bigint, _token uuid)
 RETURNS integer[]
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT array_agg(i ORDER BY i) FROM (
    SELECT i FROM public.test_versions v, generate_series(0, cardinality(v.correct) - 1) i
    WHERE v.id = _version ORDER BY md5(_token::text || i) LIMIT (SELECT COALESCE(draw, cardinality(correct)) FROM public.test_versions WHERE id = _version)) x;
$function$;

-- 10. Foglio del test per il telefono
CREATE OR REPLACE FUNCTION public.test_paper(_session_id uuid, _participant_token uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT (SELECT jsonb_agg(v.questions -> i ORDER BY i) FROM unnest(public.test_draw(v.id, _participant_token)) i)
  FROM public.course_tests c JOIN public.test_versions v ON v.id = c.version_id
  WHERE c.session_id = _session_id AND c.is_open AND EXISTS (SELECT 1 FROM public.test_identities t
    WHERE t.session_id = _session_id AND t.participant_token = _participant_token AND t.status IN ('ok','da_associare'));
$function$;

-- 11. Invio del foglio
CREATE OR REPLACE FUNCTION public.submit_paper(_session_id uuid, _participant_token uuid, _answers smallint[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE t public.course_tests; a public.attendance_seats; v public.test_versions; ids int[]; esiti boolean[] := '{}'; punti int := 0;
BEGIN
  SELECT c.* INTO t FROM public.course_tests c JOIN public.sessions s ON s.id = c.session_id
    WHERE c.session_id = _session_id AND c.is_open AND s.deleted_at IS NULL FOR SHARE OF c;
  IF NOT FOUND OR t.version_id IS NULL THEN RAISE EXCEPTION 'TEST_CLOSED'; END IF;
  IF now() > t.timer_ends_at + interval '20 seconds' THEN RAISE EXCEPTION 'TIME_UP'; END IF;
  SELECT * INTO a FROM public.attendance_seats WHERE session_id = _session_id AND participant_token = _participant_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_SEATED'; END IF;
  SELECT * INTO v FROM public.test_versions WHERE id = t.version_id;
  ids := public.test_draw(v.id, _participant_token);
  IF _answers IS NULL OR array_length(_answers, 1) IS DISTINCT FROM array_length(ids, 1) THEN RAISE EXCEPTION 'INVALID_ANSWERS'; END IF;
  FOR i IN 1..array_length(ids, 1) LOOP
    IF COALESCE(_answers[i], 0) = 0 AND (t.timer_ends_at IS NULL OR now() < t.timer_ends_at - interval '3 seconds') THEN
      RAISE EXCEPTION 'MISSING_ANSWER';
    END IF;
    esiti := esiti || COALESCE(_answers[i] = v.correct[ids[i] + 1], false);
    IF _answers[i] = v.correct[ids[i] + 1] THEN punti := punti + 1; END IF;
  END LOOP;
  INSERT INTO public.course_test_responses(session_id, participant_token, kind, answers, correct, score, student_name, seat_id, version_id, question_ids)
  VALUES (_session_id, _participant_token, t.kind, _answers, esiti, punti, a.student_name, a.seat_id, v.id, ids);
END; $function$;

-- 12. All'apertura il test prende l'ultima versione pubblicata
CREATE OR REPLACE FUNCTION public.course_tests_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.kind <> OLD.kind THEN NEW.version_id := NULL; END IF;
    IF NOT (NEW.is_open AND NOT OLD.is_open) THEN RETURN NEW; END IF;
  ELSIF NOT NEW.is_open THEN RETURN NEW;
  END IF;
  SELECT max(v.id) INTO NEW.version_id FROM public.test_versions v JOIN public.sessions s ON s.owner_id = v.owner_id
    WHERE s.id = NEW.session_id AND v.kind = NEW.kind;
  RETURN NEW;
END; $function$;
CREATE TRIGGER course_tests_version BEFORE INSERT OR UPDATE ON public.course_tests
  FOR EACH ROW EXECUTE FUNCTION public.course_tests_version();

-- 13. Con una versione pubblicata non si accettano schede delle domande di serie
CREATE OR REPLACE FUNCTION public.test_response_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.version_id IS NULL AND EXISTS (SELECT 1 FROM public.course_tests WHERE session_id = NEW.session_id AND version_id IS NOT NULL) THEN
    RAISE EXCEPTION 'TEST_CLOSED';
  END IF;
  RETURN NEW;
END; $function$;
CREATE TRIGGER course_test_responses_version BEFORE INSERT ON public.course_test_responses
  FOR EACH ROW EXECUTE FUNCTION public.test_response_version();

-- 14. Permessi delle funzioni (test_status mantiene quelli di test.sql)
REVOKE ALL ON FUNCTION public.get_test_key(text), public.publish_test(text),
  public.test_draw(bigint, uuid), public.test_paper(uuid, uuid), public.submit_paper(uuid, uuid, smallint[]),
  public.course_tests_version(), public.test_response_version()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_test_key(text), public.publish_test(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.test_paper(uuid, uuid), public.submit_paper(uuid, uuid, smallint[]) TO anon, authenticated;
-- test_draw e le due funzioni dei trigger restano senza permessi per anon e authenticated.

COMMIT;
