/* ==========================================================================
 * Titolo:         db.ts
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/features/firma/db.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Lettura e salvataggio della firma dal browser del formatore (RLS).
 * ========================================================================== */

import { supabase } from "@/integrations/supabase/client";
import { improntaCodice } from "./stato";

// Le tabelle e le funzioni della firma non sono nei tipi generati.
const db = () => supabase as any;

function esito<T>({ data, error }: { data: T; error: unknown }): T {
  if (error) throw error;
  return data;
}

/** Firma del corso (vale per tutte le sedute); null se il corso non è firmato. */
export async function leggiFirmaCorso(sessionId: string): Promise<string | null> {
  const righe = esito<{ signature_data: string }[] | null>(
    await db().rpc("firma_corso", { _session: sessionId }),
  );
  return righe?.[0]?.signature_data ?? null;
}

export async function leggiFirmaSalvata(): Promise<string | null> {
  const riga = esito<{ signature_data: string } | null>(
    await db().from("trainer_signature_default").select("signature_data").maybeSingle(),
  );
  return riga?.signature_data ?? null;
}

export async function applicaFirmaSalvata(sessionId: string): Promise<void> {
  esito(await db().rpc("applica_firma_salvata", { _session: sessionId }));
}

/** Nuovo QR: annulla quelli ancora aperti per lo stesso corso. */
export async function creaQrFirma(sessionId: string): Promise<{ codice: string; id: string }> {
  const codice = crypto.randomUUID();
  const id = esito<string>(
    await db().rpc("firma_crea_qr", { _session: sessionId, _hash: await improntaCodice(codice) }),
  );
  return { codice, id };
}

/** Vero solo quando il telefono ha usato proprio questo QR. */
export async function qrUsato(id: string): Promise<boolean> {
  const riga = esito<{ consumed_at: string | null } | null>(
    await db().from("signature_challenges").select("consumed_at").eq("id", id).maybeSingle(),
  );
  return !!riga?.consumed_at;
}
