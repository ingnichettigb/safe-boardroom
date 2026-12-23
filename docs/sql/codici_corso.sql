-- File: docs/sql/codici_corso.sql | 23/12/2026 | Sigle dei corsi, edizioni S assegnate alla creazione della sessione. Eseguire UNA volta.
BEGIN;
CREATE TABLE public.course_types (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  code text NOT NULL CHECK (code ~ '^[A-Z0-9]{3,12}$'),
  name text NOT NULL,
  kind text CHECK (kind IN ('base','specifico','evacuazione','preposti')),
  last_edition int NOT NULL DEFAULT 0 CHECK (last_edition >= 0),
  PRIMARY KEY (owner_id, code)
);
CREATE TABLE public.course_editions (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  code text NOT NULL,
  edition int NOT NULL,
  session_id uuid REFERENCES public.sessions(id) ON DELETE SET NULL,
  class_name text,
  school_year text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, code, edition)
);
CREATE INDEX course_editions_session ON public.course_editions (session_id);
REVOKE ALL ON public.course_types, public.course_editions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.course_types TO authenticated;
GRANT SELECT, INSERT ON public.course_editions TO authenticated; -- niente modifica o cancellazione
GRANT ALL ON public.course_types, public.course_editions TO service_role;
ALTER TABLE public.course_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_editions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "types owner" ON public.course_types FOR ALL TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "editions owner" ON public.course_editions FOR ALL TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));

-- il contatore non può scendere sotto un numero già assegnato
CREATE FUNCTION public.course_types_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.last_edition < COALESCE((SELECT max(edition) FROM public.course_editions e WHERE e.owner_id = NEW.owner_id AND e.code = NEW.code), 0) THEN
    RAISE EXCEPTION 'EDITION_ALREADY_USED';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER course_types_guard BEFORE UPDATE ON public.course_types FOR EACH ROW EXECUTE FUNCTION public.course_types_guard();

-- prima seduta con una sigla in elenco: FSLP08 diventa FSLP08_S3 (il blocco di riga evita doppioni)
CREATE FUNCTION public.sessions_assign_edition() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE n int;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.course_code IS DISTINCT FROM OLD.course_code AND EXISTS (SELECT 1 FROM public.course_editions e
       WHERE e.owner_id = OLD.owner_id AND e.code || '_S' || e.edition = OLD.course_code) THEN
      RAISE EXCEPTION 'COURSE_CODE_LOCKED';
    END IF;
  ELSIF NEW.sitting = 1 THEN
    UPDATE public.course_types SET last_edition = last_edition + 1
      WHERE owner_id = NEW.owner_id AND code = NEW.course_code RETURNING last_edition INTO n;
    IF FOUND THEN NEW.course_code := NEW.course_code || '_S' || n; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION public.sessions_record_edition() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.sitting = 1 THEN
    INSERT INTO public.course_editions (owner_id, code, edition, session_id, class_name, school_year)
    SELECT NEW.owner_id, t.code, t.last_edition, NEW.id, NEW.class_name, NEW.school_year
    FROM public.course_types t WHERE t.owner_id = NEW.owner_id AND t.code || '_S' || t.last_edition = NEW.course_code;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER sessions_assign_edition BEFORE INSERT OR UPDATE OF course_code ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_assign_edition();
CREATE TRIGGER sessions_record_edition AFTER INSERT ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_record_edition();

INSERT INTO public.course_types (owner_id, code, name, kind)
SELECT u.id, v.code, v.name, v.kind FROM auth.users u CROSS JOIN (VALUES
 ('FSSLRM','Completo lavoratori, rischio medio, 12 h',NULL),
 ('FSSLRB','Completo lavoratori, rischio basso, 8 h',NULL),
 ('FGLB04','Lavoratori, parte generale base, 4 h','base'),
 ('FSLP08','Lavoratori, parte specifica, 8 h','specifico'),
 ('FSLP04','Lavoratori, parte specifica, 4 h',NULL),
 ('FSLPI04','Lavoratori, specifica integrazione, 4 h',NULL),
 ('FAL006','Lavoratori, aggiornamento',NULL),
 ('FEQ003','Evacuazione, 2 h','evacuazione'),
 ('FLP012','Preposti','preposti'),
 ('FLAP06','Preposti, aggiornamento',NULL)
) AS v(code,name,kind);
COMMIT;
