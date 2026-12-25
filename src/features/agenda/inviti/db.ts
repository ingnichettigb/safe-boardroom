/* ==========================================================================
 * Titolo:         db.ts
 * Revisione:      02
 * Data revisione: 25/12/2026
 * Percorso:       src/features/agenda/inviti/db.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 1): rubrica e chiamata di invio.
 *                 02: registro degli inviti spediti.
 * ========================================================================== */
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { EsitoInviti, RichiestaInviti } from "@/lib/email-inviti";
import { leggiABlocchi } from "../use-agenda";
import type { RigaInvito } from "./stato";

export const CHIAVE_RUBRICA = ["invite-contacts"];
export const CHIAVE_REGISTRO = ["invite-log"];

export function useRegistroInviti() {
  return useQuery({
    queryKey: CHIAVE_REGISTRO,
    queryFn: () =>
      leggiABlocchi<RigaInvito>((da) =>
        supabase
          .from("invite_log")
          .select("course_id, sitting, email, sequence, planned_date, planned_time, room")
          .order("course_id")
          .order("sitting")
          .order("email")
          .range(da, da + 999),
      ),
  });
}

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

export async function spedisciInviti(richiesta: RichiestaInviti): Promise<EsitoInviti> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch("/api/email-inviti", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify(richiesta),
  });
  const risposta = (await res.json().catch(() => null)) as
    (Partial<EsitoInviti> & { error?: string }) | null;
  if (!res.ok || !risposta) throw new Error(risposta?.error ?? "Invio non riuscito.");
  return { inviati: risposta.inviati ?? 0, errori: risposta.errori ?? [] };
}
