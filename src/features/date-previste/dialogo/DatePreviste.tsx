/**
 * File:        DatePreviste.tsx
 * Percorso:    src/features/date-previste/dialogo/DatePreviste.tsx
 * Ultima mod.: 23/12/2026
 * Scopo:       Pulsante "Date": date e orari ufficiali previsti, uguali per tutte le sedute del corso.
 */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { orarioNonValido } from "@/features/registro/corsi";
import { seduteDelCorso } from "@/features/registro/use-sedute";
import type { Session } from "@/lib/safeboard";
import { CampiDate } from "../campi/CampiDate";

export function DatePreviste({ s }: { s: Session }) {
  const qc = useQueryClient();
  const [aperto, setAperto] = useState(false);
  const [date, setDate] = useState<string[]>([]);
  const [orari, setOrari] = useState<string[]>([]);
  const sedute = seduteDelCorso(s.course_kind);
  const salva = async () => {
    const prima = s.first_session_id ?? s.id;
    const planned_dates = Array.from({ length: sedute }, (_, i) => date[i] ?? "");
    const planned_times = Array.from({ length: sedute }, (_, i) => orari[i] ?? "");
    if (planned_times.some(orarioNonValido)) { toast.error("Controlla gli orari: servono inizio e fine, al massimo 4 ore."); return; }
    const campi = { planned_dates, planned_times };
    const { error } = await supabase.from("sessions").update(campi).or(`id.eq.${prima},first_session_id.eq.${prima}`);
    if (error) { toast.error("Non salvato: controlla di aver eseguito orari_previsti.sql."); return; }
    await qc.invalidateQueries({ predicate: (q) => ["my-sessions", "session", "sedute-collegate"].includes(String(q.queryKey[0])) });
    toast.success("Date e orari salvati.");
    setAperto(false);
  };
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setDate(s.planned_dates ?? []); setOrari(s.planned_times ?? []); setAperto(true); }}><CalendarDays className="h-4 w-4" /> Date</Button>
      <Dialog open={aperto} onOpenChange={setAperto}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Date e orari previsti · {s.code}</DialogTitle>
            <DialogDescription>Lascia vuoto ciò che non è ancora deciso.</DialogDescription>
          </DialogHeader>
          <CampiDate sedute={sedute} date={date} onChange={setDate} orari={orari} onOrariChange={setOrari} />
          <Button onClick={() => void salva()}>Salva date e orari</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
