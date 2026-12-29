/* ==========================================================================
 * Titolo:         BancoPrevisto.tsx
 * Revisione:      04
 * Data revisione: 29/12/2026
 * Percorso:       src/features/presenze/predisposizione/BancoPrevisto.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 *                 02: aggiornato l'avviso su test e gradimento.
 *                 03: aggiunto «Togli dal corso» con conferma in due clic.
 *                 04: banco «Previsto» in viola tratteggiato, distinto da «In attesa».
 * ========================================================================== */
import { useState, type HTMLAttributes } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2, UserCheck, UserPlus, UserX } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { togliPartecipante } from "@/features/partecipanti/dati/db";
import { cleanStudentName, NAME_MAX, seatLabel, trainerAddErrorMessage } from "../aula";
import { salvaAssenza } from "./assenze";
import { Triangoli } from "../stato/Triangoli";
import { presenteDaPrevisto } from "../stato/azioni";
import type { Previsto } from "./calcolo";

type Props = { persona: Previsto; banco: string; sessionId: string; dropProps: HTMLAttributes<HTMLDivElement>; ring: string; onSposta: (() => void) | undefined; onAltro: () => void; onChanged: () => void; chiuso: boolean };

/** Banco viola di un iscritto non ancora arrivato. Lo vede solo il formatore. */
export function BancoPrevisto({ persona, banco, sessionId, dropProps, ring, onSposta, onAltro, onChanged, chiuso }: Props) {
  const qc = useQueryClient();
  const assente = chiuso || !!persona.absent;
  const stato = assente ? "Assente" : "Previsto";
  const [aperto, setAperto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confermaTogli, setConfermaTogli] = useState(false);
  const nome = `${persona.last_name} ${persona.first_name}`;
  const cambiaAssenza = async () => {
    setBusy(true);
    await salvaAssenza(sessionId, persona.fiscal_code, !persona.absent);
    await qc.invalidateQueries({ queryKey: ["partecipanti", sessionId] });
    setBusy(false); setAperto(false);
  };
  const togli = async () => {
    setBusy(true);
    try {
      await togliPartecipante(sessionId, persona.fiscal_code);
      await qc.invalidateQueries({ queryKey: ["partecipanti", sessionId] });
      toast.success("Tolto dal corso");
      setAperto(false);
      setConfermaTogli(false);
      onChanged();
    } catch {
      toast.error("Operazione non riuscita: riprova.");
    } finally {
      setBusy(false);
    }
  };
  const segna = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("trainer_add_attendance_seat", { _session_id: sessionId, _seat_id: banco, _student_name: cleanStudentName(nome).slice(0, NAME_MAX), _student_class: persona.class_name.trim().toUpperCase().slice(0, 20) });
    setBusy(false);
    if (error) toast.error(trainerAddErrorMessage(error.message));
    else {
      toast.success("Presenza segnata"); setAperto(false);
      if (persona.absent) await salvaAssenza(sessionId, persona.fiscal_code, false);
    }
    onChanged();
  };
  return (
    <div {...dropProps} className={`min-h-20 w-full rounded-md ${ring}`}>
      <Triangoli nome={nome} onPresente={() => { if (!busy) void presenteDaPrevisto(sessionId, banco, persona).then(onChanged); }} onAssente={() => { if (!persona.absent) void cambiaAssenza(); }}>
      <button type="button" aria-label={`${onSposta ? "Sposta qui" : stato}: ${nome}, ${seatLabel(banco)}`} onClick={onSposta ?? (() => { setConfermaTogli(false); setAperto(true); })}
        className={`flex h-full min-h-20 w-full flex-col rounded-md border-2 p-1.5 pt-4 text-left ${assente ? "border-red-600 bg-red-200 text-red-950" : "border-dashed border-violet-500 bg-violet-200 text-violet-950"}`}>
        <span className="line-clamp-2 break-words text-xs font-semibold uppercase leading-tight sm:text-sm">{nome}</span>
        <span className="text-[11px] leading-tight">{persona.class_name}</span>
        <span className="mt-0.5 text-[11px] font-bold leading-tight">{onSposta ? "Sposta qui" : stato}</span>
      </button>
      </Triangoli>
      <Dialog open={aperto} onOpenChange={(o) => { setAperto(o); if (!o) setConfermaTogli(false); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{nome}</DialogTitle>
            <DialogDescription>{seatLabel(banco)}. Usa "Segna presente" solo se l'alunno non ha il telefono: per il test verrà riconosciuto scrivendo cognome e nome.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-wrap gap-2">
            {confermaTogli
              ? <Button type="button" variant="destructive" disabled={busy} onClick={() => void togli()}><Trash2 className="h-4 w-4" /> Conferma: togli</Button>
              : <Button type="button" variant="outline" disabled={busy} onClick={() => setConfermaTogli(true)}><Trash2 className="h-4 w-4" /> Togli dal corso</Button>}
            <Button type="button" variant="outline" disabled={busy} onClick={cambiaAssenza}><UserX className="h-4 w-4" /> {persona.absent ? "Annulla assenza" : "Segna assente"}</Button>
            <Button type="button" variant="outline" onClick={() => { setAperto(false); setConfermaTogli(false); onAltro(); }}><UserPlus className="h-4 w-4" /> Aggiungi un altro alunno</Button>
            <Button type="button" disabled={busy} onClick={segna}><UserCheck className="h-4 w-4" /> Segna presente</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
