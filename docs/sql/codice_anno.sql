-- File: docs/sql/codice_anno.sql | Progetto: SafeBoard | Data: 26/12/2026
-- Scopo: anno scolastico davanti al codice delle sessioni esistenti (N6PCYP -> 26-27_N6PCYP)
-- e correzione dei refusi del corso 26_FLAP06_S2. Si può rieseguire senza doppi prefissi.
-- Eseguire DOPO aver pubblicato l'app aggiornata e mai durante un corso.
BEGIN;

-- Copia dei vecchi codici, non leggibile dall'app: serve per tornare indietro.
CREATE TABLE IF NOT EXISTS public.sessions_code_backup (
  session_id uuid PRIMARY KEY, old_code text NOT NULL, saved_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.sessions_code_backup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sessions_code_backup FROM anon, authenticated;

INSERT INTO public.sessions_code_backup (session_id, old_code)
SELECT id, code FROM public.sessions WHERE code !~ '^[0-9]{2}-[0-9]{2}_'
ON CONFLICT (session_id) DO NOTHING;

-- Anno salvato nella sessione; se manca, dalla data di creazione (l'anno cambia il 1° settembre).
UPDATE public.sessions s SET code =
  CASE WHEN s.school_year ~ '^[0-9]{4}/[0-9]{4}$'
    THEN substr(s.school_year, 3, 2) || '-' || substr(s.school_year, 8, 2)
    ELSE to_char((s.created_at AT TIME ZONE 'Europe/Rome') - interval '8 months', 'YY') || '-' ||
         to_char((s.created_at AT TIME ZONE 'Europe/Rome') + interval '4 months', 'YY')
  END || '_' || s.code
WHERE s.code !~ '^[0-9]{2}-[0-9]{2}_';

-- Refusi del corso in beta.
UPDATE public.sessions SET title = replace(title, '2026-20247', '2026-2027') WHERE title LIKE '%2026-20247%';
UPDATE public.sessions SET class_name = 'Agg. preposti 2026-2027' WHERE course_code = '26_FLAP06_S2';
UPDATE public.course_editions SET class_name = 'Agg. preposti 2026-2027' WHERE full_code = '26_FLAP06_S2';

COMMIT;

-- Controllo.
SELECT code, school_year, title, class_name FROM public.sessions ORDER BY created_at DESC;

-- Per tornare indietro (solo se necessario):
-- UPDATE public.sessions s SET code = b.old_code FROM public.sessions_code_backup b WHERE b.session_id = s.id;
