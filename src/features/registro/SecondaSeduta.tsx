/**
 * File:        SecondaSeduta.tsx
 * Percorso:    src/features/registro/SecondaSeduta.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Pulsante della Regia per il corso Specifico: crea la seconda seduta o passa da una seduta all'altra.
 */
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Loader2, Repeat } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Session } from "@/lib/safeboard";
import { creaSecondaSeduta, useSeduteCollegate } from "./use-sedute";

export function SecondaSeduta({ s, userId }: { s: Session; userId: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const sedute = useSeduteCollegate(s);
  const [aperto, setAperto] = useState(false);
  const [busy, setBusy] = useState(false);
  if (s.course_kind !== "specifico" || !sedute.data) return null;
  const { prima, seconda } = sedute.data;

  if (s.sitting === 2)
    return prima ? (
      <Button variant="outline" asChild><Link to="/regia/$code" params={{ code: prima.code }}><Repeat className="h-4 w-4" /> Vai alla prima seduta ({prima.code})</Link></Button>
    ) : null;
  if (seconda)
    return <Button variant="outline" asChild><Link to="/regia/$code" params={{ code: seconda.code }}><Repeat className="h-4 w-4" /> Vai alla seconda seduta ({seconda.code})</Link></Button>;

  const crea = async () => {
    setBusy(true);
    try {
      const code = await creaSecondaSeduta(s, userId);
      void qc.invalidateQueries({ queryKey: ["sedute-collegate"] });
      setAperto(false);
      toast.success(`Seconda seduta creata: ${code}.`);
      void navigate({ to: "/regia/$code", params: { code } });
    } catch {
      toast.error("Non è stato possibile creare la seconda seduta: riprova.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button variant="outline" onClick={() => setAperto(true)}><CalendarPlus className="h-4 w-4" /> Crea seconda seduta</Button>
      <Dialog open={aperto} onOpenChange={(o) => { if (!busy) setAperto(o); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Creare la seconda seduta?</DialogTitle>
            <DialogDescription>Verrà creata una nuova sessione con stessa classe, codice corso e anno, ma con un nuovo codice, un nuovo QR e una nuova mappa aula: i banchi possono essere diversi dalla prima seduta. Nel registro le due sedute si uniscono.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAperto(false)} disabled={busy}>Annulla</Button>
            <Button onClick={() => { void crea(); }} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Crea seconda seduta</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
