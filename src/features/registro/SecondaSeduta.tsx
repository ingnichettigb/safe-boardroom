/**
 * File:        SecondaSeduta.tsx
 * Percorso:    src/features/registro/SecondaSeduta.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Pulsante della Regia per i corsi a più sedute: crea la successiva o passa da una seduta all'altra.
 */
import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Loader2, Repeat } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { copiaPartecipanti } from "@/features/partecipanti/dati/db";
import type { Session } from "@/lib/safeboard";
import { creaSeduta, ORDINALI, seduteDelCorso, useSeduteCollegate } from "./use-sedute";

export function SecondaSeduta({ s, userId }: { s: Session; userId: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const sedute = useSeduteCollegate(s);
  const [aperto, setAperto] = useState(false);
  const [busy, setBusy] = useState(false);
  const totale = seduteDelCorso(s.course_kind);
  if (totale < 2 || !sedute.data) return null;
  const tutte = sedute.data;
  const prima = tutte.find((x) => (x.sitting ?? 1) === 1);
  if (!prima) return null;
  const altre = tutte.filter((x) => x.id !== s.id);
  const nuova = tutte.length + 1;
  const nome = ORDINALI[nuova - 1] ?? "";

  const crea = async () => {
    setBusy(true);
    try {
      const code = await creaSeduta(prima, userId, nuova);
      await copiaPartecipanti(prima.id, code).catch(() => toast.error("Seduta creata, ma i partecipanti non sono stati copiati."));
      void qc.invalidateQueries({ queryKey: ["sedute-collegate"] });
      setAperto(false);
      toast.success(`Seduta ${nuova} creata: ${code}.`);
      void navigate({ to: "/regia/$code", params: { code } });
    } catch {
      toast.error("Non è stato possibile creare la seduta: riprova.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {altre.map((x) => (
        <Button key={x.id} variant="outline" asChild><Link to="/regia/$code" params={{ code: x.code }}><Repeat className="h-4 w-4" /> Vai alla {ORDINALI[(x.sitting ?? 1) - 1]} seduta ({x.code})</Link></Button>
      ))}
      {nuova <= totale && <Button variant="outline" onClick={() => setAperto(true)}><CalendarPlus className="h-4 w-4" /> Crea {nome} seduta</Button>}
      <Dialog open={aperto} onOpenChange={(o) => { if (!busy) setAperto(o); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Creare la {nome} seduta?</DialogTitle>
            <DialogDescription>Verrà creata una nuova sessione con stessa classe, codice corso e anno, ma con un nuovo codice, un nuovo QR e una nuova mappa aula: i banchi possono essere diversi dalle altre sedute. Nel registro le sedute si uniscono.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAperto(false)} disabled={busy}>Annulla</Button>
            <Button onClick={() => { void crea(); }} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Crea {nome} seduta</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
