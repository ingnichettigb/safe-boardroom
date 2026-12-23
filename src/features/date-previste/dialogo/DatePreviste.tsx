/** Pulsante "Date": aggiunge o cambia le date previste, uguali per tutte le sedute del corso. */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { seduteDelCorso } from "@/features/registro/use-sedute";
import type { Session } from "@/lib/safeboard";
import { CampiDate } from "../campi/CampiDate";

export function DatePreviste({ s }: { s: Session }) {
  const qc = useQueryClient();
  const [aperto, setAperto] = useState(false);
  const [date, setDate] = useState<string[]>([]);
  const sedute = seduteDelCorso(s.course_kind);
  const salva = async () => {
    const prima = s.first_session_id ?? s.id;
    const planned_dates = Array.from({ length: sedute }, (_, i) => date[i] ?? "");
    const { error } = await supabase.from("sessions").update({ planned_dates }).or(`id.eq.${prima},first_session_id.eq.${prima}`);
    if (error) { toast.error("Date non salvate: controlla di aver eseguito date_previste.sql."); return; }
    await qc.invalidateQueries({ predicate: (q) => ["my-sessions", "session", "sedute-collegate"].includes(String(q.queryKey[0])) });
    toast.success("Date salvate.");
    setAperto(false);
  };
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setDate(s.planned_dates ?? []); setAperto(true); }}><CalendarDays className="h-4 w-4" /> Date</Button>
      <Dialog open={aperto} onOpenChange={setAperto}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Date previste · {s.code}</DialogTitle>
            <DialogDescription>Lascia vuote quelle non ancora decise.</DialogDescription>
          </DialogHeader>
          <CampiDate sedute={sedute} date={date} onChange={setDate} />
          <Button onClick={() => void salva()}>Salva date</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
