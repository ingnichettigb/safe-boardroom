/**
 * File:        DatePreviste.tsx
 * Percorso:    src/features/date-previste/dialogo/DatePreviste.tsx
 * Ultima mod.: 25/12/2026
 * Modifica:    Pulsante "Date e aula" condiviso da Home, Agenda, Regia e Registro; nessuna operazione sugli inviti.
 * Scopo:       Date, orari ufficiali previsti e aule per tutte le sedute del corso.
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
  const [aule, setAule] = useState<string[]>([]);
  const sedute = seduteDelCorso(s.course_kind);
  const salva = async () => {
    const prima = s.first_session_id ?? s.id;
    const planned_dates = Array.from({ length: sedute }, (_, i) => date[i] ?? "");
    const planned_times = Array.from({ length: sedute }, (_, i) => orari[i] ?? "");
    if (planned_times.some(orarioNonValido)) { toast.error("Controlla gli orari: servono inizio e fine, al massimo 4 ore."); return; }
    const planned_rooms = Array.from({ length: sedute }, (_, i) => (aule[i] ?? "").trim());
    // L'aula si invia solo se serve: senza aule_previste.sql il salvataggio di date e orari continua a funzionare.
    const conAule = planned_rooms.some(Boolean) || !!s.planned_rooms;
    const campi = { planned_dates, planned_times, ...(conAule ? { planned_rooms } : {}) };
    const { error } = await supabase.from("sessions").update(campi).or(`id.eq.${prima},first_session_id.eq.${prima}`);
    if (error) { toast.error("Non salvato: controlla di aver eseguito orari_previsti.sql e aule_previste.sql."); return; }
    await qc.invalidateQueries({ predicate: (q) => ["my-sessions", "session", "sedute-collegate"].includes(String(q.queryKey[0])) });
    toast.success("Date, orari e aula salvati.");
    setAperto(false);
  };
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setDate(s.planned_dates ?? []); setOrari(s.planned_times ?? []); setAule(s.planned_rooms ?? []); setAperto(true); }}><CalendarDays className="h-4 w-4" /> Date e aula</Button>
      <Dialog open={aperto} onOpenChange={setAperto}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Date, orari e aula · {s.code}</DialogTitle>
            <DialogDescription>Lascia vuoto ciò che non è ancora deciso.</DialogDescription>
          </DialogHeader>
          <CampiDate sedute={sedute} date={date} onChange={setDate} orari={orari} onOrariChange={setOrari} aule={aule} onAuleChange={setAule} auleUsate={qc.getQueriesData<Session[]>({ queryKey: ["my-sessions"] }).flatMap(([, l]) => l ?? []).map((x) => x.planned_rooms)} />
          <Button onClick={() => void salva()}>Salva date, orari e aula</Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
