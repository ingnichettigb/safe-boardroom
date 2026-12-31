-- File: firma_formatore_controllo.sql | Percorso: docs/sql/ | Ultima modifica: 2026-12-31 | Revisione: 01
-- Progetto: SafeBoard | Scopo: controllo di sola lettura. Attese 10 righe, tutte OK.
WITH t(nome) AS (VALUES ('trainer_signature_default'), ('session_signatures'), ('signature_challenges')),
f(nome) AS (VALUES
  ('public.firma_prima_seduta(uuid)'), ('public.firma_corso(uuid)'),
  ('public.applica_firma_salvata(uuid)'), ('public.firma_crea_qr(uuid,text)'))
SELECT 'tabella protetta: ' || t.nome AS controllo,
  CASE WHEN c.relrowsecurity
    AND NOT has_table_privilege('anon', c.oid, 'SELECT,INSERT,UPDATE,DELETE')
    AND EXISTS (SELECT 1 FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = t.nome)
  THEN 'OK' ELSE 'NO' END AS esito
FROM t LEFT JOIN pg_class c ON c.oid = to_regclass('public.' || t.nome)
UNION ALL
SELECT 'funzione: ' || f.nome,
  CASE WHEN to_regprocedure(f.nome) IS NOT NULL
    AND has_function_privilege('authenticated', to_regprocedure(f.nome), 'EXECUTE')
    AND NOT has_function_privilege('anon', to_regprocedure(f.nome), 'EXECUTE')
  THEN 'OK' ELSE 'NO' END
FROM f
UNION ALL
SELECT 'consumo QR solo dal server',
  CASE WHEN has_function_privilege('service_role', 'public.firma_qr_consuma(text,text,boolean)', 'EXECUTE')
    AND NOT has_function_privilege('authenticated', 'public.firma_qr_consuma(text,text,boolean)', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.firma_qr_consuma(text,text,boolean)', 'EXECUTE')
  THEN 'OK' ELSE 'NO' END
UNION ALL
SELECT 'nessuna policy per gli anonimi',
  CASE WHEN NOT EXISTS (SELECT 1 FROM pg_policies p JOIN t ON t.nome = p.tablename
    WHERE 'anon' = ANY (p.roles) OR 'public' = ANY (p.roles)) THEN 'OK' ELSE 'NO' END
UNION ALL
SELECT 'vincolo sulla dimensione della firma',
  CASE WHEN (SELECT count(*) FROM pg_constraint
    WHERE contype = 'c' AND pg_get_constraintdef(oid) LIKE '%163862%') >= 2
  THEN 'OK' ELSE 'NO' END;
