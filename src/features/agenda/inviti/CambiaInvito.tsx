/* ==========================================================================
 * Titolo:         CambiaInvito.tsx
 * Revisione:      01
 * Data revisione: 25/12/2026
 * Percorso:       src/features/agenda/inviti/CambiaInvito.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Inviti (fase 2): conferma di aggiornamento o annullamento.
 * ========================================================================== */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { dataIt } from "@/features/date-previste/testo/testo";
import type { EsitoInviti } from "@/lib/email-inviti";
import { CHIAVE_REGISTRO, spedisciInviti } from "./db";
import { nomeInvito, orarioInvito, type InvitoSpedito } from "./stato";

const quando = (data: string, orario: string, aula: string) =>
  [dataIt(data), orario.replace("-", "–"), aula].filter(Boolean).join(" · ");

export function CambiaInvito({
  invito,
  azione,
  onChiudi,
}: {
  invito: InvitoSpedito;
  azione: "aggiorna" | "annulla";
  onChiudi: () => void;
}) {
  const qc = useQueryClient();
  const [attesa, setAttesa] = useState(false);
  const [esito, setEsito] = useState<EsitoInviti | null>(null);
  const annulla = azione === "annulla";
  const nuovo = invito.incontro;

  const invia = async () => {
    setAttesa(true);
    try {
      const r = await spedisciInviti({ azione, corsoId: invito.corsoId, seduta: invito.seduta });
      setEsito(r);
      if (!r.errori.length) toast.success(`Email spedite: ${r.inviati}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Invio non riuscito.");
    } finally {
      await qc.invalidateQueries({ queryKey: CHIAVE_REGISTRO });
      setAttesa(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !attesa && onChiudi()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {annulla ? "Annulla invito" : "Aggiorna invito"} · {nomeInvito(invito)}
          </DialogTitle>
          <DialogDescription>
            {annulla
              ? "I destinatari ricevono la cancellazione dell'appuntamento. Il corso in SafeBoard non cambia."
              : "I destinatari ricevono il nuovo invito, che sostituisce il precedente."}
          </DialogDescription>
        </DialogHeader>
        {!annulla && nuovo && (
          <p className="text-sm font-semibold text-primary">
            Nuovo: {quando(nuovo.data, orarioInvito(nuovo), nuovo.aula)}
          </p>
        )}
        <ul className="space-y-1 text-sm">
          {invito.righe.map((r) => (
            <li key={r.email} className="break-words">
              {r.email}
              <span className="text-muted-foreground">
                {" "}
                · aveva ricevuto {quando(r.planned_date, r.planned_time, r.room)}
              </span>
            </li>
          ))}
        </ul>
        {esito && (
          <div role="status" className="text-sm">
            <p className="font-semibold">Email spedite: {esito.inviati}</p>
            {esito.errori.map((x) => (
              <p key={x} className="text-destructive">
                {x}
              </p>
            ))}
          </div>
        )}
        <Button disabled={attesa || !!esito} onClick={() => void invia()}>
          {attesa ? "Invio in corso…" : `Conferma e invia ${invito.righe.length} email`}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
