/**
 * File:        ConfermaForte.tsx
 * Percorso:    src/features/alunni/ConfermaForte.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Conferma per le cancellazioni: semplice, oppure con una parola da scrivere quando si cancellano molti alunni.
 */
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type Conferma = { titolo: string; descrizione: string; azione: string; parola?: string; esegui: () => Promise<void> };

export function ConfermaForte({ conferma, onClose }: { conferma: Conferma | null; onClose: () => void }) {
  const [scritto, setScritto] = useState("");
  const [busy, setBusy] = useState(false);
  const chiudi = () => { if (!busy) { setScritto(""); onClose(); } };
  const pronto = !conferma?.parola || scritto.trim().toUpperCase() === conferma.parola;
  const vai = async () => {
    if (!conferma || !pronto) return;
    setBusy(true);
    try { await conferma.esegui(); setScritto(""); onClose(); } finally { setBusy(false); }
  };
  return (
    <Dialog open={!!conferma} onOpenChange={(o) => { if (!o) chiudi(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{conferma?.titolo}</DialogTitle>
          <DialogDescription>{conferma?.descrizione}</DialogDescription>
        </DialogHeader>
        {conferma?.parola && (
          <div className="space-y-2">
            <Label htmlFor="parola-conferma">Per confermare scrivi <span className="font-bold">{conferma.parola}</span></Label>
            <Input id="parola-conferma" autoComplete="off" value={scritto} onChange={(e) => setScritto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void vai(); }} />
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={chiudi} disabled={busy}>Annulla</Button>
          <Button className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={!pronto || busy} onClick={() => { void vai(); }}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {conferma?.azione}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
