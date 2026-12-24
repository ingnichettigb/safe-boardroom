/* ==========================================================================
 * Titolo:         Richieste.tsx
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/stato/Richieste.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { seatLabel, type Occupant } from "../aula";

/** Alunni che dal QR chiedono un banco preso da un altro telefono. */
export function Richieste({ sessionId, persone }: { sessionId: string; persone: Occupant[] }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["presenze-richieste", sessionId],
    refetchInterval: 3000,
    queryFn: async () => {
      const { data, error } = await supabase.from("seat_requests").select("id, student_name, seat_id").eq("session_id", sessionId).eq("status", "attesa").order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const rispondi = async (id: string, ok: boolean) => {
    const { error } = await supabase.rpc("resolve_seat_request", { _id: id, _accept: ok });
    if (error) toast.error("Richiesta non eseguita: controlla che ci sia un banco libero.");
    await qc.invalidateQueries({ queryKey: ["presenze-richieste", sessionId] });
    await qc.invalidateQueries({ queryKey: ["presenze-occupants", sessionId] });
  };
  return (
    <>
      {q.data?.map((r) => (
        <div key={r.id} role="alert" className="mb-3 flex flex-wrap items-center gap-3 rounded-md border-2 border-warning p-3 text-sm font-semibold">
          <span>{r.student_name} chiede {seatLabel(r.seat_id)}, occupato da {persone.find((p) => p.seat_id === r.seat_id)?.student_name ?? "nessuno"}.</span>
          <Button size="sm" onClick={() => void rispondi(r.id, true)}>Scambia</Button>
          <Button size="sm" variant="outline" onClick={() => void rispondi(r.id, false)}>Rifiuta</Button>
        </div>
      ))}
    </>
  );
}
