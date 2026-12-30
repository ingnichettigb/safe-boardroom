-- File: corso_aggiornamento_preposti.sql | Percorso: docs/sql/ | Ultima mod.: 30/12/2026 (vincoli estesi a integrazione) (specifico_4h)
-- Scopo: aggiunge il corso "Aggiornamento preposti" (FLAP06), con domande e argomenti propri.
-- Eseguire nell'editor SQL PRIMA di pubblicare il codice. Richiede corso_aggiornamento.sql.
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

-- 2. argomenti aggiunti ai Preposti: copiati una sola volta (solo finche' FLAP06 non e' stata spostata)
INSERT INTO public.course_extra_topics (owner_id, course_kind, sort_order, text, created_at)
SELECT e.owner_id, 'aggiornamento_preposti', e.sort_order, e.text, e.created_at
FROM public.course_extra_topics e
WHERE e.course_kind = 'preposti' AND btrim(e.text) <> ''
  AND EXISTS (SELECT 1 FROM public.course_types t WHERE t.owner_id = e.owner_id AND t.code = 'FLAP06' AND t.kind = 'preposti');

-- 3. FLAP06 passa al nuovo corso; il contatore delle edizioni resta
UPDATE public.course_types SET kind = 'aggiornamento_preposti' WHERE code = 'FLAP06';

-- 4. risposte corrette delle domande di serie
INSERT INTO public.course_test_keys (kind, correct)
SELECT 'aggiornamento_preposti', correct FROM public.course_test_keys WHERE kind = 'preposti'
ON CONFLICT (kind) DO NOTHING;

-- 5. bozza di "Gestione domande" dei Preposti, se esiste (poi vive per conto suo)
INSERT INTO public.test_bank (owner_id, kind, draft, draw)
SELECT owner_id, 'aggiornamento_preposti', draft, draw FROM public.test_bank WHERE kind = 'preposti'
ON CONFLICT (owner_id, kind) DO NOTHING;

COMMIT;

-- Controllo (sola lettura): inviare il risultato.
SELECT 'Vincoli aggiornati (attesi 5)' AS controllo, count(*)::text AS valore,
       CASE WHEN count(*) = 5 THEN 'OK' ELSE 'ERRORE' END AS esito
  FROM pg_constraint WHERE contype = 'c' AND pg_get_constraintdef(oid) LIKE '%aggiornamento_preposti%'
UNION ALL SELECT 'Sigla FLAP06', string_agg(kind || ' (edizioni ' || last_edition || ')', ', '),
       CASE WHEN bool_and(kind = 'aggiornamento_preposti') THEN 'OK' ELSE 'ERRORE' END
  FROM public.course_types WHERE code = 'FLAP06'
UNION ALL SELECT 'Risposte del test', COALESCE(max(cardinality(correct))::text, 'mancano'),
       CASE WHEN max(cardinality(correct)) = 35 THEN 'OK' ELSE 'DA VEDERE' END
  FROM public.course_test_keys WHERE kind = 'aggiornamento_preposti'
UNION ALL SELECT 'Bozze domande copiate', count(*)::text, 'INFO' FROM public.test_bank WHERE kind = 'aggiornamento_preposti'
UNION ALL SELECT 'Argomenti aggiunti copiati', count(*)::text, 'INFO' FROM public.course_extra_topics WHERE course_kind = 'aggiornamento_preposti';
