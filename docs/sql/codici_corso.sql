-- File: docs/sql/codici_corso.sql | 30/12/2026 (corso specifico 4 ore; prima: FAI004) | Sigle dei corsi e codice progressivo AA_SIGLA_Sn (es. 26_FGLB04_S14).
-- Si può rieseguire: non azzera i contatori e non cancella i codici già assegnati.
BEGIN;
CREATE TABLE IF NOT EXISTS public.course_types (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  code text NOT NULL CHECK (code ~ '^[A-Z0-9]{3,12}$'),
  name text NOT NULL,
  kind text CHECK (kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione')),
  last_edition int NOT NULL DEFAULT 0 CHECK (last_edition >= 0),
  PRIMARY KEY (owner_id, code)
);
CREATE TABLE IF NOT EXISTS public.course_editions (
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  code text NOT NULL,
  edition int NOT NULL,
  session_id uuid REFERENCES public.sessions(id) ON DELETE SET NULL,
  class_name text,
  school_year text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, code, edition)
);
ALTER TABLE public.course_editions ADD COLUMN IF NOT EXISTS full_code text;
UPDATE public.course_editions SET full_code = code || '_S' || edition WHERE full_code IS NULL;
CREATE INDEX IF NOT EXISTS course_editions_session ON public.course_editions (session_id);

REVOKE ALL ON public.course_types, public.course_editions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.course_types TO authenticated;
GRANT SELECT, INSERT ON public.course_editions TO authenticated; -- niente modifica o cancellazione
GRANT ALL ON public.course_types, public.course_editions TO service_role;
ALTER TABLE public.course_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_editions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "types owner" ON public.course_types;
CREATE POLICY "types owner" ON public.course_types FOR ALL TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
DROP POLICY IF EXISTS "editions owner" ON public.course_editions;
CREATE POLICY "editions owner" ON public.course_editions FOR ALL TO authenticated
  USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));

-- il contatore non può scendere sotto un numero già assegnato
CREATE OR REPLACE FUNCTION public.course_types_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.last_edition < COALESCE((SELECT max(edition) FROM public.course_editions e WHERE e.owner_id = NEW.owner_id AND e.code = NEW.code), 0) THEN
    RAISE EXCEPTION 'EDITION_ALREADY_USED';
  END IF;
  RETURN NEW;
END $$;

-- prima seduta: FGLB04 diventa 26_FGLB04_S14 (il blocco di riga evita doppioni)
CREATE OR REPLACE FUNCTION public.sessions_assign_edition() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE n int;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.course_code IS DISTINCT FROM OLD.course_code AND EXISTS (SELECT 1 FROM public.course_editions e
       WHERE e.owner_id = OLD.owner_id AND e.full_code = OLD.course_code) THEN
      RAISE EXCEPTION 'COURSE_CODE_LOCKED';
    END IF;
  ELSIF NEW.sitting = 1 THEN
    UPDATE public.course_types SET last_edition = last_edition + 1
      WHERE owner_id = NEW.owner_id AND code = NEW.course_code RETURNING last_edition INTO n;
    IF FOUND THEN
      -- AA = primo anno dell'anno scolastico (2026/2027 -> 26)
      NEW.course_code := COALESCE(substring(NEW.school_year from 3 for 2), to_char(now(), 'YY'))
        || '_' || NEW.course_code || '_S' || n;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.sessions_record_edition() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.sitting = 1 THEN
    INSERT INTO public.course_editions (owner_id, code, edition, session_id, class_name, school_year, full_code)
    SELECT NEW.owner_id, t.code, t.last_edition, NEW.id, NEW.class_name, NEW.school_year, NEW.course_code
    FROM public.course_types t
    WHERE t.owner_id = NEW.owner_id AND NEW.course_code ~ ('^[0-9]{2}_' || t.code || '_S' || t.last_edition || '$');
  END IF;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS course_types_guard ON public.course_types;
CREATE TRIGGER course_types_guard BEFORE UPDATE ON public.course_types FOR EACH ROW EXECUTE FUNCTION public.course_types_guard();
DROP TRIGGER IF EXISTS sessions_assign_edition ON public.sessions;
CREATE TRIGGER sessions_assign_edition BEFORE INSERT OR UPDATE OF course_code ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_assign_edition();
DROP TRIGGER IF EXISTS sessions_record_edition ON public.sessions;
CREATE TRIGGER sessions_record_edition AFTER INSERT ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_record_edition();

-- Legenda: ogni sigla vale per un solo tipo di corso. Il contatore esistente resta.
INSERT INTO public.course_types (owner_id, code, name, kind)
SELECT u.id, v.code, v.name, v.kind FROM auth.users u CROSS JOIN (VALUES
 ('FGLB04','Corso lavoratori, solo parte generale base, 4 h','base'),
 ('FSLP08','Corso lavoratori, solo parte specifica, 8 h','specifico'),
 ('FSLP04','CORSO LAVORATORI SOLO PARTE SPECIFICA 4H (rischio basso)','specifico_4h'),
 ('FSLPI04','CORSO LAVORATORI SOLO PARTE SPECIFICA INTEGRAZIONE 4H (rischio medio)','specifico_4h'),
 ('FSLP12','Corso lavoratori, solo parte specifica, 12 h','specifico'),
 ('FAL006','Corso lavoratori, aggiornamento','aggiornamento_specifico'),
 ('FEQ002','Corso per evacuazione','evacuazione'),
 ('FLP012','Corso preposti','preposti'),
 ('FLAP06','Corso preposti, aggiornamento','aggiornamento_preposti'),
 ('FAI004','CORSO LAVORATORI INTEGRAZIONE AGGIORNAMENTO PER CAMBIO SEDE O MANSIONE','integrazione')
) AS v(code,name,kind)
ON CONFLICT (owner_id, code) DO UPDATE SET name = EXCLUDED.name, kind = EXCLUDED.kind;

-- Sigle tolte dalla legenda (lo storico in course_editions resta)
DELETE FROM public.course_types WHERE code IN ('FSSLRM','FSSLRB','FEQ003');
COMMIT;
