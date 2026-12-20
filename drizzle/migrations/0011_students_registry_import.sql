CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  school_year text NOT NULL,
  class_name text NOT NULL,
  last_name text NOT NULL,
  first_name text NOT NULL,
  fiscal_code text NOT NULL,
  birth_place text,
  birth_date date,
  sex text,
  school text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT students_school_year_format CHECK (school_year ~ '^[0-9]{4}/[0-9]{4}$'),
  CONSTRAINT students_class_name_length CHECK (char_length(class_name) BETWEEN 1 AND 30),
  CONSTRAINT students_last_name_length CHECK (char_length(last_name) BETWEEN 1 AND 80),
  CONSTRAINT students_first_name_length CHECK (char_length(first_name) BETWEEN 1 AND 80),
  CONSTRAINT students_fiscal_code_format CHECK (fiscal_code ~ '^[A-Z0-9]{16}$'),
  CONSTRAINT students_sex_value CHECK (sex IS NULL OR sex IN ('M', 'F')),
  CONSTRAINT students_owner_year_fiscal_code_key UNIQUE (owner_id, school_year, fiscal_code)
);

CREATE INDEX students_owner_year_class_name_idx
  ON public.students (owner_id, school_year, class_name, last_name, first_name);

-- Personal data of minors: only the signed-in owner reaches the table.
REVOKE ALL ON public.students FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.students TO authenticated;

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "students owner select" ON public.students FOR SELECT TO authenticated
  USING ((select auth.uid()) = owner_id);
CREATE POLICY "students owner insert" ON public.students FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "students owner update" ON public.students FOR UPDATE TO authenticated
  USING ((select auth.uid()) = owner_id)
  WITH CHECK ((select auth.uid()) = owner_id);
CREATE POLICY "students owner delete" ON public.students FOR DELETE TO authenticated
  USING ((select auth.uid()) = owner_id);

CREATE FUNCTION public.students_set_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.students_set_updated_at() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER students_set_updated_at
  BEFORE UPDATE ON public.students
  FOR EACH ROW EXECUTE FUNCTION public.students_set_updated_at();

-- SECURITY INVOKER: the caller's RLS applies, so each trainer only writes own rows.
CREATE FUNCTION public.import_students(_school_year text, _rows jsonb)
RETURNS TABLE(inserted integer, updated integer)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
#variable_conflict use_column
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'NOT_AUTHENTICATED'; END IF;
  IF _rows IS NULL OR jsonb_typeof(_rows) <> 'array' THEN RAISE EXCEPTION 'INVALID_ROWS'; END IF;
  IF jsonb_array_length(_rows) > 500 THEN RAISE EXCEPTION 'TOO_MANY_ROWS'; END IF;

  -- One statement: either every row goes in or none does.
  RETURN QUERY
  WITH up AS (
    INSERT INTO public.students AS s
      (owner_id, school_year, class_name, last_name, first_name, fiscal_code, birth_place, birth_date, sex, school)
    SELECT
      uid,
      _school_year,
      trim(r->>'class_name'),
      trim(r->>'last_name'),
      trim(r->>'first_name'),
      upper(trim(r->>'fiscal_code')),
      nullif(trim(r->>'birth_place'), ''),
      nullif(trim(r->>'birth_date'), '')::date,
      nullif(upper(trim(r->>'sex')), ''),
      nullif(trim(r->>'school'), '')
    FROM jsonb_array_elements(_rows) AS r
    ON CONFLICT (owner_id, school_year, fiscal_code) DO UPDATE SET
      class_name = EXCLUDED.class_name,
      last_name = EXCLUDED.last_name,
      first_name = EXCLUDED.first_name,
      birth_place = EXCLUDED.birth_place,
      birth_date = EXCLUDED.birth_date,
      sex = EXCLUDED.sex,
      school = EXCLUDED.school,
      updated_at = now()
    RETURNING (s.xmax = 0) AS is_new
  )
  SELECT
    (count(*) FILTER (WHERE up.is_new))::integer,
    (count(*) FILTER (WHERE NOT up.is_new))::integer
  FROM up;
END; $$;

REVOKE ALL ON FUNCTION public.import_students(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_students(text, jsonb) TO authenticated;

ALTER TABLE public.sessions
  ADD COLUMN school_year text,
  ADD CONSTRAINT sessions_school_year_format
    CHECK (school_year IS NULL OR school_year ~ '^[0-9]{4}/[0-9]{4}$');