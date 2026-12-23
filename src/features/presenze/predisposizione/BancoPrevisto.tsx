import { useState, type HTMLAttributes } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cleanStudentName, NAME_MAX, seatLabel, trainerAddErrorMessage } from "../aula";
import type { Previsto } from "./calcolo";

type Props = { persona: Previsto; banco: string; sessionId: string; dropProps: HTMLAttributes<HTMLDivElement>; ring: string; onSposta: (() => void) | undefined; onAltro: () => void; onChanged: () => void };

/** Banco azzurro di un iscritto non ancora arrivato. Lo vede solo il formatore. */
export function BancoPrevisto({ persona, banco, sessionId, dropProps, ring, onSposta, onAltro, onChanged }: Props) {
  const [aperto, setAperto] = useState(false);
  const [busy, setBusy] = useState(false);
  const nome = `${persona.last_name} ${persona.first_name}`;
  const segna = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("trainer_add_attendance_seat", { _session_id: sessionId, _seat_id: banco, _student_name: cleanStudentName(nome).slice(0, NAME_MAX), _student_class: persona.class_name.trim().toUpperCase().slice(0, 20) });
    setBusy(false);
    if (error) toast.error(trainerAddErrorMessage(error.message));
    else { toast.success("Presenza segnata"); setAperto(false); }
    onChanged();
  };
  return (
    <div {...dropProps} className={`min-h-20 w-full rounded-md ${ring}`}>
      <button type="button" aria-label={`${onSposta ? "Sposta qui" : "Previsto"}: ${nome}, ${seatLabel(banco)}`} onClick={onSposta ?? (() => setAperto(true))}
        className="flex h-full min-h-20 w-full flex-col rounded-md border-2 border-sky-500 bg-sky-200 p-1.5 text-left text-sky-950">
        <span className="line-clamp-2 break-words text-xs font-semibold uppercase leading-tight sm:text-sm">{nome}</span>
        <span className="text-[11px] leading-tight">{persona.class_name}</span>
        <span className="mt-0.5 text-[11px] font-bold leading-tight">{onSposta ? "Sposta qui" : "Previsto"}</span>
      </button>
      <Dialog open={aperto} onOpenChange={setAperto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{nome}</DialogTitle>
            <DialogDescription>{seatLabel(banco)}. Usa "Segna presente" solo se l'alunno non ha il telefono: questa registrazione non è collegata a nessun telefono, quindi non potrà compilare test e gradimento.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => { setAperto(false); onAltro(); }}><UserPlus className="h-4 w-4" /> Aggiungi un altro alunno</Button>
            <Button type="button" disabled={busy} onClick={segna}><UserCheck className="h-4 w-4" /> Segna presente</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
