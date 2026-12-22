-- ============================================================================
-- File:            gradimento.sql
-- Progetto:        SafeBoard (repo ingnichettigb/safe-boardroom)
-- Percorso:        docs/sql/gradimento.sql  (copia di archivio nel repo)
-- Dove eseguirlo:  editor SQL di Lovable Cloud, tutto il file in una volta, una sola volta
-- Versione:        1.0
-- Ultima modifica: 22/12/2026
-- Autore:          preparato da Claude per Dott. Ing. Nichetti Gian Battista
-- Base:            commit ba80616
-- Scopo:           test di gradimento (15 voti da 1 a 4, motivo obbligatorio su 1 e 2,
--                  domanda finale a scelta, autore visibile solo al formatore)
-- ============================================================================
BEGIN;

-- 1. Apertura e chiusura, una riga per seduta
CREATE TABLE public.satisfaction_surveys (
  session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  is_open boolean NOT NULL DEFAULT false,
  opened_at timestamptz,
  closed_at timestamptz
);

-- 2. Schede (senza nome)
CREATE TABLE public.satisfaction_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  participant_token uuid NOT NULL,
  answers smallint[] NOT NULL
    CHECK (array_length(answers, 1) = 15 AND answers <@ ARRAY[1,2,3,4]::smallint[]),
  reasons jsonb NOT NULL DEFAULT '{}',
  questions_answer text NOT NULL CHECK (questions_answer IN ('si','no','nessuna')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, participant_token)
);

-- 3. Autore: tabella separata, come post_authors
CREATE TABLE public.satisfaction_authors (
  response_id uuid PRIMARY KEY REFERENCES public.satisfaction_responses(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  real_author_name text NOT NULL,
  seat_id text NOT NULL
);
CREATE INDEX satisfaction_authors_session_id_idx ON public.satisfaction_authors (session_id);

-- 4. Permessi: solo il formatore proprietario; gli alunni passano dalle due funzioni
REVOKE ALL ON public.satisfaction_surveys, public.satisfaction_responses, public.satisfaction_authors FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.satisfaction_surveys TO authenticated;
GRANT SELECT, DELETE ON public.satisfaction_responses TO authenticated;
GRANT SELECT ON public.satisfaction_authors TO authenticated;
GRANT ALL ON public.satisfaction_surveys, public.satisfaction_responses, public.satisfaction_authors TO service_role;

ALTER TABLE public.satisfaction_surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.satisfaction_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.satisfaction_authors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "satisfaction surveys owner" ON public.satisfaction_surveys FOR ALL TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())))
  WITH CHECK (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));
CREATE POLICY "satisfaction responses owner read" ON public.satisfaction_responses FOR SELECT TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));
-- Cancellare una scheda permette all'alunno di rifarla
CREATE POLICY "satisfaction responses owner delete" ON public.satisfaction_responses FOR DELETE TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));
CREATE POLICY "satisfaction authors owner read" ON public.satisfaction_authors FOR SELECT TO authenticated
  USING (session_id IN (SELECT s.id FROM public.sessions s WHERE s.owner_id = (select auth.uid())));

-- 5. Cosa deve mostrare il telefono
CREATE FUNCTION public.satisfaction_status(_session_id uuid, _participant_token uuid)
RETURNS TABLE(is_open boolean, seated boolean, already_sent boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT
    COALESCE((SELECT v.is_open FROM public.satisfaction_surveys v WHERE v.session_id = s.id), false),
    EXISTS (SELECT 1 FROM public.attendance_seats a WHERE a.session_id = s.id AND a.participant_token = _participant_token),
    EXISTS (SELECT 1 FROM public.satisfaction_responses r WHERE r.session_id = s.id AND r.participant_token = _participant_token)
  FROM public.sessions s WHERE s.id = _session_id AND s.deleted_at IS NULL;
$$;

-- 6. Invio. Gli errori dicono cosa manca (es. MISSING_REASON:7)
CREATE FUNCTION public.submit_satisfaction(_session_id uuid, _participant_token uuid, _answers smallint[], _reasons jsonb, _questions_answer text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE a public.attendance_seats; clean jsonb := '{}'; txt text; new_id uuid;
BEGIN
  PERFORM 1 FROM public.satisfaction_surveys v JOIN public.sessions s ON s.id = v.session_id
    WHERE v.session_id = _session_id AND v.is_open AND s.deleted_at IS NULL FOR SHARE OF v;
  IF NOT FOUND THEN RAISE EXCEPTION 'SURVEY_CLOSED'; END IF;

  SELECT * INTO a FROM public.attendance_seats x
    WHERE x.session_id = _session_id AND x.participant_token = _participant_token;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_SEATED'; END IF;

  IF EXISTS (SELECT 1 FROM public.satisfaction_responses r
             WHERE r.session_id = _session_id AND r.participant_token = _participant_token) THEN
    RAISE EXCEPTION 'ALREADY_SENT';
  END IF;

  IF _answers IS NULL OR array_ndims(_answers) <> 1 OR array_lower(_answers, 1) <> 1 OR array_length(_answers, 1) <> 15 THEN
    RAISE EXCEPTION 'INVALID_ANSWERS';
  END IF;
  FOR i IN 1..15 LOOP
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
    VALUES (_session_id, _participant_token, _answers, clean, _questions_answer)
    RETURNING id INTO new_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'ALREADY_SENT';
  END;
  INSERT INTO public.satisfaction_authors(response_id, session_id, real_author_name, seat_id)
  VALUES (new_id, _session_id, a.student_name, a.seat_id);
END; $$;

REVOKE ALL ON FUNCTION public.satisfaction_status(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_satisfaction(uuid, uuid, smallint[], jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.satisfaction_status(uuid, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_satisfaction(uuid, uuid, smallint[], jsonb, text) TO anon, authenticated, service_role;

-- 7. Contatore in tempo reale in Regia
ALTER PUBLICATION supabase_realtime ADD TABLE public.satisfaction_responses;

COMMIT;
