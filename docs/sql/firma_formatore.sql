-- File: firma_formatore.sql | Percorso: docs/sql/ | Ultima modifica: 2026-12-31 | Revisione: 01
-- Progetto: SafeBoard | Scopo: firma grafica del formatore (tabelle, permessi, funzioni).
-- Quando: PRIMA del push del codice. Si può rieseguire senza danni.
BEGIN;

CREATE TABLE IF NOT EXISTS public.trainer_signature_default (
  owner_id uuid PRIMARY KEY,
  signature_data text NOT NULL
    CHECK (signature_data LIKE 'data:image/png;base64,%' AND length(signature_data) <= 163862),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.session_signatures (
  session_id uuid PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  signature_data text NOT NULL
    CHECK (signature_data LIKE 'data:image/png;base64,%' AND length(signature_data) <= 163862),
  method text NOT NULL CHECK (method IN ('mobile_qr', 'saved')),
  signed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.signature_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS signature_challenges_session_idx
  ON public.signature_challenges (session_id);

ALTER TABLE public.trainer_signature_default ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signature_challenges ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.trainer_signature_default, public.session_signatures,
  public.signature_challenges FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trainer_signature_default,
  public.session_signatures, public.signature_challenges TO authenticated;
GRANT ALL ON public.trainer_signature_default, public.session_signatures,
  public.signature_challenges TO service_role;

DROP POLICY IF EXISTS firma_predefinita_owner ON public.trainer_signature_default;
CREATE POLICY firma_predefinita_owner ON public.trainer_signature_default FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()))
  WITH CHECK (owner_id = (select auth.uid()));

DROP POLICY IF EXISTS firma_corso_owner ON public.session_signatures;
CREATE POLICY firma_corso_owner ON public.session_signatures FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()))
  WITH CHECK (owner_id = (select auth.uid()) AND EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.id = session_id AND s.owner_id = (select auth.uid())));

DROP POLICY IF EXISTS firma_qr_owner ON public.signature_challenges;
CREATE POLICY firma_qr_owner ON public.signature_challenges FOR ALL TO authenticated
  USING (owner_id = (select auth.uid()))
  WITH CHECK (owner_id = (select auth.uid()) AND EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.id = session_id AND s.owner_id = (select auth.uid())));

-- La firma è del corso: si usa sempre la prima seduta. Solo sessioni proprie e non cestinate.
CREATE OR REPLACE FUNCTION public.firma_prima_seduta(_session uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT coalesce(s.first_session_id, s.id) FROM public.sessions s
  WHERE s.id = _session AND s.owner_id = auth.uid() AND s.deleted_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.firma_corso(_session uuid)
RETURNS TABLE (signature_data text, signed_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT f.signature_data, f.signed_at FROM public.session_signatures f
  WHERE f.session_id = public.firma_prima_seduta(_session);
$$;

CREATE OR REPLACE FUNCTION public.applica_firma_salvata(_session uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE prima uuid := public.firma_prima_seduta(_session);
BEGIN
  IF prima IS NULL THEN RAISE EXCEPTION 'SESSIONE_NON_VALIDA'; END IF;
  INSERT INTO public.session_signatures (session_id, owner_id, signature_data, method, signed_at)
  SELECT prima, d.owner_id, d.signature_data, 'saved', now()
  FROM public.trainer_signature_default d WHERE d.owner_id = auth.uid()
  ON CONFLICT (session_id) DO UPDATE
    SET signature_data = EXCLUDED.signature_data, method = 'saved', signed_at = now();
  IF NOT FOUND THEN RAISE EXCEPTION 'FIRMA_NON_SALVATA'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.firma_crea_qr(_session uuid, _hash text) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE prima uuid := public.firma_prima_seduta(_session); nuovo uuid;
BEGIN
  IF prima IS NULL THEN RAISE EXCEPTION 'SESSIONE_NON_VALIDA'; END IF;
  -- Un solo QR valido per corso.
  DELETE FROM public.signature_challenges c WHERE c.session_id = prima AND c.owner_id = auth.uid();
  INSERT INTO public.signature_challenges (token_hash, session_id, owner_id, expires_at)
  VALUES (_hash, prima, auth.uid(), now() + interval '15 minutes')
  RETURNING id INTO nuovo;
  RETURN nuovo;
END $$;

-- Solo il server: consumo e salvataggio insieme; se qualcosa fallisce il QR resta valido.
CREATE OR REPLACE FUNCTION public.firma_qr_consuma(_hash text, _data text, _predefinita boolean)
RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE sfida record;
BEGIN
  UPDATE public.signature_challenges c SET consumed_at = now()
  WHERE c.token_hash = _hash AND c.consumed_at IS NULL AND c.expires_at > now()
    AND EXISTS (SELECT 1 FROM public.sessions s WHERE s.id = c.session_id AND s.deleted_at IS NULL)
  RETURNING c.session_id, c.owner_id INTO sfida;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.session_signatures (session_id, owner_id, signature_data, method, signed_at)
  VALUES (sfida.session_id, sfida.owner_id, _data, 'mobile_qr', now())
  ON CONFLICT (session_id) DO UPDATE
    SET signature_data = EXCLUDED.signature_data, method = 'mobile_qr', signed_at = now();
  IF _predefinita THEN
    INSERT INTO public.trainer_signature_default (owner_id, signature_data, updated_at)
    VALUES (sfida.owner_id, _data, now())
    ON CONFLICT (owner_id) DO UPDATE
      SET signature_data = EXCLUDED.signature_data, updated_at = now();
  END IF;
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.firma_prima_seduta(uuid), public.firma_corso(uuid),
  public.applica_firma_salvata(uuid), public.firma_crea_qr(uuid, text),
  public.firma_qr_consuma(text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.firma_prima_seduta(uuid), public.firma_corso(uuid),
  public.applica_firma_salvata(uuid), public.firma_crea_qr(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.firma_qr_consuma(text, text, boolean) TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
