/* ==========================================================================
 * Titolo:         db.ts
 * Revisione:      01
 * Data revisione: 25/12/2026
 * Percorso:       src/features/agenda/inviti/db.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): rubrica e chiamata di invio.
 * ========================================================================== */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { EsitoInviti } from "@/lib/email-inviti";

export const CHIAVE_RUBRICA = ["invite-contacts"];

export function useRubrica() {
  return useQuery({
    queryKey: CHIAVE_RUBRICA,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invite_contacts")
        .select("id, name, email")
        .order("name");
      if (error) throw error;
      return data;
    },
  });
}

export async function spedisciInviti(corsoId: string, contattiIds: string[]): Promise<EsitoInviti> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch("/api/email-inviti", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify({ corsoId, contattiIds }),
  });
  const risposta = (await res.json().catch(() => null)) as
    (Partial<EsitoInviti> & { error?: string }) | null;
  if (!res.ok || !risposta) throw new Error(risposta?.error ?? "Invio non riuscito.");
  return { inviati: risposta.inviati ?? 0, errori: risposta.errori ?? [] };
}
