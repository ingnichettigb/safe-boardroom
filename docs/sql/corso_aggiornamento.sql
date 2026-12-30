-- File: corso_aggiornamento.sql | Percorso: docs/sql/ | Ultima mod.: 30/12/2026 (vincoli estesi a integrazione) (specifico_4h)
-- Aggiunge il corso "Aggiornamento specifico" (FAL006). Eseguire UNA volta nell'editor SQL, prima di pubblicare il codice.
BEGIN;

-- toglie i vecchi vincoli sul tipo di corso, qualunque nome abbiano
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT conrelid::regclass AS tab, conname FROM pg_constraint
    WHERE contype = 'c'
      AND conrelid IN ('public.sessions'::regclass, 'public.course_types'::regclass, 'public.course_extra_topics'::regclass,
                       'public.course_tests'::regclass, 'public.course_test_keys'::regclass)
      AND pg_get_constraintdef(oid) LIKE '%''specifico''%'
      AND pg_get_constraintdef(oid) NOT LIKE '%sitting%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tab, r.conname);
  END LOOP;
END $$;

ALTER TABLE public.sessions ADD CONSTRAINT sessions_course_kind_check CHECK (course_kind IS NULL OR course_kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));
ALTER TABLE public.course_types ADD CONSTRAINT course_types_kind_check CHECK (kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));
ALTER TABLE public.course_extra_topics ADD CONSTRAINT course_extra_topics_kind_check CHECK (course_kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));
ALTER TABLE public.course_tests ADD CONSTRAINT course_tests_kind_check CHECK (kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));
ALTER TABLE public.course_test_keys ADD CONSTRAINT course_test_keys_kind_check CHECK (kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));

-- FAL006 passa al nuovo corso; il contatore delle edizioni resta
UPDATE public.course_types SET kind = 'aggiornamento_specifico' WHERE code = 'FAL006';

-- risposte corrette: copiate dal test Specifico
INSERT INTO public.course_test_keys (kind, correct)
SELECT 'aggiornamento_specifico', correct FROM public.course_test_keys WHERE kind = 'specifico'
ON CONFLICT (kind) DO NOTHING;

COMMIT;
