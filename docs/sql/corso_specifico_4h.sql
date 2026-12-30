-- File: corso_specifico_4h.sql | Percorso: docs/sql/ | Revisione: 01 | Ultima mod.: 30/12/2026
-- Progetto: SafeBoard | Scopo: aggiunge il "Corso specifico 4 ore" (specifico_4h): sigle FSLP04 e FSLPI04,
--           chiave del test (35 risposte) e argomenti copiati dallo Specifico.
-- Eseguire nell'editor SQL PRIMA di pubblicare il codice. Richiede corso_integrazione.sql. Rieseguibile.
BEGIN;

-- 1. toglie i vecchi vincoli sul tipo di corso (non quelli sulle sedute) e li ricrea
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
  -- course_topic_texts non ha uno script nel deposito: se ha un vincolo sul tipo di corso, lo si aggiorna
  FOR r IN SELECT conrelid::regclass AS tab, conname FROM pg_constraint
    WHERE contype = 'c' AND conrelid = to_regclass('public.course_topic_texts')
      AND pg_get_constraintdef(oid) LIKE '%''specifico''%'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', r.tab, r.conname);
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I CHECK (course_kind IN (''base'',''specifico'',''specifico_4h'',''evacuazione'',''preposti'',''aggiornamento_specifico'',''aggiornamento_preposti'',''integrazione''))', r.tab, r.conname);
  END LOOP;
END $$;

ALTER TABLE public.sessions ADD CONSTRAINT sessions_course_kind_check CHECK (course_kind IS NULL OR course_kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));
ALTER TABLE public.course_types ADD CONSTRAINT course_types_kind_check CHECK (kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));
ALTER TABLE public.course_extra_topics ADD CONSTRAINT course_extra_topics_kind_check CHECK (course_kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));
ALTER TABLE public.course_tests ADD CONSTRAINT course_tests_kind_check CHECK (kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));
ALTER TABLE public.course_test_keys ADD CONSTRAINT course_test_keys_kind_check CHECK (kind IN ('base','specifico','specifico_4h','evacuazione','preposti','aggiornamento_specifico','aggiornamento_preposti','integrazione'));

-- 2. sigle: FSLP04 cambia solo nome e tipo (il contatore resta)
UPDATE public.course_types
   SET name = 'CORSO LAVORATORI SOLO PARTE SPECIFICA 4H (rischio basso)', kind = 'specifico_4h'
 WHERE code = 'FSLP04';

INSERT INTO public.course_types (owner_id, code, name, kind, last_edition)
SELECT o.owner_id, 'FSLPI04', 'CORSO LAVORATORI SOLO PARTE SPECIFICA INTEGRAZIONE 4H (rischio medio)', 'specifico_4h',
       COALESCE((SELECT max(e.edition) FROM public.course_editions e WHERE e.owner_id = o.owner_id AND e.code = 'FSLPI04'), 0)
  FROM (SELECT DISTINCT owner_id FROM public.course_types) o
ON CONFLICT (owner_id, code) DO UPDATE SET name = EXCLUDED.name, kind = EXCLUDED.kind;

-- 3. risposte corrette delle 35 domande: copiate dal test Specifico
INSERT INTO public.course_test_keys (kind, correct)
SELECT 'specifico_4h', correct FROM public.course_test_keys WHERE kind = 'specifico'
ON CONFLICT (kind) DO NOTHING;

-- 4. argomenti aggiunti a mano
INSERT INTO public.course_extra_topics (owner_id, course_kind, sort_order, text, created_at)
SELECT e.owner_id, 'specifico_4h', e.sort_order, e.text, e.created_at
  FROM public.course_extra_topics e
 WHERE e.course_kind = 'specifico' AND btrim(e.text) <> ''
   AND NOT EXISTS (SELECT 1 FROM public.course_extra_topics x
                    WHERE x.owner_id = e.owner_id AND x.course_kind = 'specifico_4h' AND x.text = e.text);

-- 5. testi degli argomenti modificati nel Registro
INSERT INTO public.course_topic_texts (owner_id, course_kind, base_text, text)
SELECT owner_id, 'specifico_4h', base_text, text FROM public.course_topic_texts WHERE course_kind = 'specifico'
ON CONFLICT (owner_id, course_kind, base_text) DO NOTHING;

COMMIT;

-- Controllo (sola lettura): nessuna riga deve dare ERRORE. 0 argomenti copiati è normale se lo Specifico non ne ha.
SELECT '01 Vincoli aggiornati (attesi 5)' AS controllo, count(*)::text AS valore,
       CASE WHEN count(*) = 5 THEN 'OK' ELSE 'ERRORE' END AS esito
  FROM pg_constraint WHERE contype = 'c' AND pg_get_constraintdef(oid) LIKE '%''specifico_4h''%'
   AND conrelid IN ('public.sessions'::regclass, 'public.course_types'::regclass, 'public.course_extra_topics'::regclass,
                    'public.course_tests'::regclass, 'public.course_test_keys'::regclass)
UNION ALL SELECT '02 Sigle 4 ore', COALESCE(string_agg(code || ' ' || kind || ' (ultimo S ' || last_edition || ')', ', ' ORDER BY code), 'mancano'),
       CASE WHEN count(*) >= 2 AND bool_and(kind = 'specifico_4h') THEN 'OK' ELSE 'ERRORE' END
  FROM public.course_types WHERE code IN ('FSLP04','FSLPI04')
UNION ALL SELECT '03 FSLP08 e FSLP12', COALESCE(string_agg(code || ' ' || kind, ', ' ORDER BY code), 'mancano'),
       CASE WHEN bool_and(kind = 'specifico') THEN 'OK' ELSE 'DA VEDERE' END
  FROM public.course_types WHERE code IN ('FSLP08','FSLP12')
UNION ALL SELECT '04 Risposte del test (attese 35)', COALESCE(max(cardinality(correct))::text, 'mancano'),
       CASE WHEN max(cardinality(correct)) = 35 THEN 'OK' ELSE 'ERRORE' END
  FROM public.course_test_keys WHERE kind = 'specifico_4h'
UNION ALL SELECT '05 Argomenti aggiunti (Specifico / 4 ore)',
       count(*) FILTER (WHERE course_kind = 'specifico') || ' / ' || count(*) FILTER (WHERE course_kind = 'specifico_4h'), 'INFO'
  FROM public.course_extra_topics
UNION ALL SELECT '06 Testi modificati (Specifico / 4 ore)',
       count(*) FILTER (WHERE course_kind = 'specifico') || ' / ' || count(*) FILTER (WHERE course_kind = 'specifico_4h'), 'INFO'
  FROM public.course_topic_texts
UNION ALL SELECT '07 Timer: usa il corso della sessione',
       COALESCE(bool_and(prosrc LIKE '%COALESCE(s.course_kind%')::text, 'funzione assente'),
       CASE WHEN bool_and(prosrc LIKE '%COALESCE(s.course_kind%') THEN 'OK' ELSE 'DA VEDERE' END
  FROM pg_proc WHERE proname = 'set_test_timer'
ORDER BY 1;
