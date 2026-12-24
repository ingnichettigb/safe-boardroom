/* ==========================================================================
 * Titolo:         Richieste.tsx
 * Revisione:      02
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/stato/Richieste.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Registro presenze con ore spuntate, ordine confermabile, limite 35 e subentro.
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
      const { data, error } = await supabase.from("seat_requests").select("id, student_name, seat_id, kind").eq("session_id", sessionId).eq("status", "attesa").order("created_at");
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
  const candidati = useQuery({
    queryKey: ["presenze-subentro", sessionId],
    enabled: !!q.data?.some((r) => r.kind === "limite"),
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("subentro_candidati", { _session_id: sessionId });
      if (error) throw error;
      return data;
    },
  });
  const subentra = async (id: string, cf: string) => {
    if (!cf) return;
    const { error } = await supabase.rpc("resolve_limit_request", { _id: id, _esce_cf: cf });
    if (error) toast.error("Subentro non eseguito: riprova.");
    await qc.invalidateQueries();
  };
  return (
    <>
      {q.data?.map((r) => (
        <div key={r.id} role="alert" className="mb-3 flex flex-wrap items-center gap-3 rounded-md border-2 border-warning p-3 text-sm font-semibold">
          {r.kind === "limite" ? (
            <>
              <span>Registro completo (35): {r.student_name} chiede di entrare.</span>
              <select aria-label="Subentra al posto di" value="" onChange={(e) => void subentra(r.id, e.target.value)} className="h-9 rounded-md border bg-background px-2">
                <option value="">Subentra al posto di…</option>
                {candidati.data?.map((c) => <option key={c.cf} value={c.cf}>{c.nome}</option>)}
              </select>
            </>
          ) : (<>
          <span>{r.student_name} chiede {seatLabel(r.seat_id)}, occupato da {persone.find((p) => p.seat_id === r.seat_id)?.student_name ?? "nessuno"}.</span>
          <Button size="sm" onClick={() => void rispondi(r.id, true)}>Scambia</Button>
          </>)}
          <Button size="sm" variant="outline" onClick={() => void rispondi(r.id, false)}>Rifiuta</Button>
        </div>
      ))}
    </>
  );
}
