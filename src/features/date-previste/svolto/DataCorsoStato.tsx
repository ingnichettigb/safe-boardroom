/* ==========================================================================
 * Titolo:         DataCorsoStato.tsx
 * Revisione:      02
 * Data revisione: 28/12/2026
 * Percorso:       src/features/date-previste/svolto/DataCorsoStato.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      useArrivo riusato dai colori delle sessioni.
 *                 Precedente: Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
/** Mostra le date previste o "Svolto il"; se la data effettiva è diversa, chiede cosa fare. */
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { dataSeduta } from "@/features/registro/sedute";
import { seduteDelCorso } from "@/features/registro/use-sedute";
import type { Session } from "@/lib/safeboard";
import { dataIt, testoDate } from "../testo/testo";

/** Primo arrivo registrato nella seduta. */
export function useArrivo(sessionId: string) {
  return useQuery({
    queryKey: ["primo-arrivo", sessionId],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("attendance_seats").select("created_at").eq("session_id", sessionId).eq("state", "presente").order("created_at").limit(1);
      if (error) throw error;
      return data[0]?.created_at ?? null;
    },
  });
}

export function DataCorsoStato({ s }: { s: Session }) {
  const qc = useQueryClient();
  const [dopo, setDopo] = useState(false);
  const arrivo = useArrivo(s.id);
  const n = s.sitting ?? 1;
  const nome = seduteDelCorso(s.course_kind) > 1 ? `Seduta ${n} svolta` : "Svolto";
  const effettiva = arrivo.data ? dataSeduta([arrivo.data], s.created_at) : "";
  const prevista = dataIt(s.planned_dates?.[n - 1]);
  const svolto = dataIt(s.held_date) || (effettiva && (!prevista || prevista === effettiva) ? effettiva : "");

  const scegli = async (data: string) => {
    const { error } = await supabase.from("sessions").update({ held_date: data.split("/").reverse().join("-") }).eq("id", s.id);
    if (error) { toast.error("Scelta non salvata: controlla di aver eseguito data_svolta.sql."); return; }
    await qc.invalidateQueries({ predicate: (q) => ["my-sessions", "session", "sedute-collegate"].includes(String(q.queryKey[0])) });
  };

  if (svolto) return <p className="text-sm font-semibold text-primary">{nome} il {svolto}</p>;
  return (
    <>
      {testoDate(s.planned_dates) && <p className="text-sm font-semibold text-primary">{testoDate(s.planned_dates)}</p>}
      {effettiva && !dopo && (
        <div role="alert" className="mt-2 rounded-md border-2 border-warning p-2 text-sm">
          <p className="flex items-center gap-1 font-semibold text-warning"><TriangleAlert className="h-4 w-4" /> Data variata: prevista il {prevista}, presenze registrate il {effettiva}. Quale vale?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void scegli(effettiva)}>Effettiva {effettiva}</Button>
            <Button size="sm" variant="outline" onClick={() => void scegli(prevista)}>Prevista {prevista}</Button>
            <Button size="sm" variant="ghost" onClick={() => setDopo(true)}>Decido dopo</Button>
          </div>
        </div>
      )}
    </>
  );
}
