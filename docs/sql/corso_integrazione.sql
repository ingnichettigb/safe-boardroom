-- File: corso_integrazione.sql | Percorso: docs/sql/ | Ultima mod.: 30/12/2026 (specifico_4h)
-- Scopo: aggiunge il corso "Integrazione per cambio sede o mansione" (FAI004), 4 ore in 1 seduta.
-- Eseguire nell'editor SQL PRIMA di pubblicare il codice. Richiede corso_aggiornamento_preposti.sql. Rieseguibile.
BEGIN;

-- 1. toglie i vecchi vincoli sul tipo di corso (non quelli sulle sedute)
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

-- 2. sigla FAI004 per ogni formatore; se esiste gia' non cambia (contatore compreso)
INSERT INTO public.course_types (owner_id, code, name, kind)
SELECT DISTINCT owner_id, 'FAI004', 'CORSO LAVORATORI INTEGRAZIONE AGGIORNAMENTO PER CAMBIO SEDE O MANSIONE', 'integrazione'
FROM public.course_types
ON CONFLICT (owner_id, code) DO NOTHING;

-- 3. risposte corrette delle domande di serie: copiate dal test Specifico
INSERT INTO public.course_test_keys (kind, correct)
SELECT 'integrazione', correct FROM public.course_test_keys WHERE kind = 'specifico'
ON CONFLICT (kind) DO NOTHING;

-- 4. bozza di "Gestione domande" dello Specifico, se esiste (poi vive per conto suo)
INSERT INTO public.test_bank (owner_id, kind, draft, draw)
SELECT owner_id, 'integrazione', draft, draw FROM public.test_bank WHERE kind = 'specifico'
ON CONFLICT (owner_id, kind) DO NOTHING;

COMMIT;

-- Controllo (sola lettura): tutte le righe devono dare OK (INFO e' solo informativo).
SELECT 'Vincoli aggiornati (attesi 5)' AS controllo, count(*)::text AS valore,
       CASE WHEN count(*) = 5 THEN 'OK' ELSE 'ERRORE' END AS esito
  FROM pg_constraint WHERE contype = 'c' AND pg_get_constraintdef(oid) LIKE '%''integrazione''%'
UNION ALL SELECT 'Sigla FAI004', COALESCE(string_agg(kind || ' (edizioni ' || last_edition || ')', ', '), 'manca'),
       CASE WHEN bool_and(kind = 'integrazione') THEN 'OK' ELSE 'ERRORE' END
  FROM public.course_types WHERE code = 'FAI004'
UNION ALL SELECT 'Risposte del test (attese 35)', COALESCE(max(cardinality(correct))::text, 'mancano'),
       CASE WHEN max(cardinality(correct)) = 35 THEN 'OK' ELSE 'DA VEDERE' END
  FROM public.course_test_keys WHERE kind = 'integrazione'
UNION ALL SELECT 'Bozze domande copiate', count(*)::text, 'INFO' FROM public.test_bank WHERE kind = 'integrazione';
