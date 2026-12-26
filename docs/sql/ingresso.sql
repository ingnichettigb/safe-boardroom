-- File: docs/sql/ingresso.sql | Versione 3 | Data: 26/12/2026
-- Da eseguire tutto in una volta nell'editor SQL di Lovable Cloud (anche se avevi già eseguito la versione 1).
-- Scopo: associazione fra due sessioni e QR unico. Rimuovere l'associazione NON tocca presenze, test e gradimenti.
BEGIN;
-- due righe per associazione (A->B e B->A): così ogni sessione ne ha una sola
CREATE TABLE IF NOT EXISTS public.session_links (
  session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  other_id uuid NOT NULL UNIQUE REFERENCES public.sessions(id) ON DELETE CASCADE,
  CHECK (session_id <> other_id)
);
ALTER TABLE public.session_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.session_links FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.link_get(_session_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT jsonb_build_object('code', o.code, 'corso', o.course_kind)
  FROM public.session_links l
  JOIN public.sessions s ON s.id = l.session_id AND s.owner_id = auth.uid()
  JOIN public.sessions o ON o.id = l.other_id AND o.deleted_at IS NULL
  WHERE l.session_id = _session_id;
$$;

CREATE OR REPLACE FUNCTION public.link_set(_session_id uuid, _code text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE o uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.sessions WHERE id = _session_id AND owner_id = auth.uid() AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'FORBIDDEN'; END IF;
  SELECT id INTO o FROM public.sessions WHERE code = upper(btrim(_code)) AND owner_id = auth.uid() AND deleted_at IS NULL;
  IF o IS NULL OR o = _session_id THEN RAISE EXCEPTION 'NOT_FOUND'; END IF;
  -- via le associazioni con sessioni cestinate
  DELETE FROM public.session_links l USING public.sessions x
    WHERE x.deleted_at IS NOT NULL AND x.owner_id = auth.uid() AND x.id IN (l.session_id, l.other_id);
  IF EXISTS (SELECT 1 FROM public.session_links WHERE session_id IN (_session_id, o)) THEN RAISE EXCEPTION 'ALREADY_LINKED'; END IF;
  INSERT INTO public.session_links VALUES (_session_id, o), (o, _session_id);
END; $$;

CREATE OR REPLACE FUNCTION public.link_remove(_session_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  DELETE FROM public.session_links l USING public.sessions s
  WHERE s.id = _session_id AND s.owner_id = auth.uid() AND _session_id IN (l.session_id, l.other_id);
$$;

REVOKE ALL ON FUNCTION public.link_get(uuid), public.link_set(uuid, text), public.link_remove(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.link_get(uuid), public.link_set(uuid, text), public.link_remove(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.ingresso_doppio(_a text, _b text, _last text, _first text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH s AS (
    SELECT x.* FROM public.sessions x WHERE x.code IN (_a, _b) AND x.deleted_at IS NULL
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'code', s.code,
    'corso', s.course_kind,
    'trovato', public.test_norm(_last) <> '' AND public.test_norm(_first) <> '' AND EXISTS (
      SELECT 1 FROM public.session_participants p WHERE p.session_id = s.id
        AND public.test_norm(p.last_name || p.first_name) IN (public.test_norm(_last || _first), public.test_norm(_first || _last))),
    -- banco già assegnato dalla Regia a questo nome
    'banco', (SELECT a.seat_id FROM public.attendance_seats a WHERE a.session_id = s.id AND a.origin = 'regia'
      AND public.attendance_name_key(a.student_name) IN (public.attendance_name_key(_last || ' ' || _first), public.attendance_name_key(_first || ' ' || _last)) LIMIT 1),
    'fase', CASE
      WHEN EXISTS (SELECT 1 FROM public.satisfaction_surveys g WHERE g.session_id = s.id AND g.is_open) THEN 'gradimento'
      WHEN EXISTS (SELECT 1 FROM public.course_tests t WHERE t.session_id = s.id AND t.is_open) THEN 'test'
      ELSE 'presenze' END
  ) ORDER BY (s.code = _b)), '[]'::jsonb)
  FROM s WHERE EXISTS (SELECT 1 FROM public.session_links l
    JOIN s x ON x.id = l.session_id AND x.code = _a JOIN s y ON y.id = l.other_id AND y.code = _b);
$$;
REVOKE ALL ON FUNCTION public.ingresso_doppio(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ingresso_doppio(text,text,text,text) TO anon, authenticated;
COMMIT;
