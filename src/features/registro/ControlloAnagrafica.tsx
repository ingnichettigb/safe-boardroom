/* ==========================================================================
 * Titolo:         ControlloAnagrafica.tsx
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/registro/ControlloAnagrafica.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nuovo: finestra dei nominativi da sistemare.
 * ========================================================================== */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { chiaveClasse } from "@/features/alunni/anagrafica";
import { SchedaAlunno } from "@/features/alunni/SchedaAlunno";
import type { Alunno } from "@/features/alunni/dati";
import type { Problema } from "./controllo";

type Props = {
  problemi: Problema<Alunno>[];
  anno: string;
  classeCorso: string;
  classi: readonly string[];
  onSalvato: () => void;
  onContinua: () => void;
  onAnnulla: () => void;
};

export function ControlloAnagrafica({ problemi, anno, classeCorso, classi, onSalvato, onContinua, onAnnulla }: Props) {
  const [aperta, setAperta] = useState<Problema<Alunno> | null>(null);

  if (aperta) {
    const { riga, scheda } = aperta;
    const [cognome = "", ...nome] = riga.nome.split(" ");
    const classe = classi.find((c) => chiaveClasse(c) === chiaveClasse(riga.classe || classeCorso)) ?? "";
    return (
      <SchedaAlunno key={riga.key} alunno={scheda} anno={anno} classi={classi}
        iniziali={{ last_name: cognome, first_name: nome.join(" "), class_name: classe, fiscal_code: riga.cf ?? "" }}
        onClose={() => setAperta(null)} onSalvato={() => { setAperta(null); onSalvato(); }} />
    );
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onAnnulla(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{problemi.length ? `Anagrafica da sistemare (${problemi.length})` : "Anagrafica completa"}</DialogTitle>
          <DialogDescription>
            {problemi.length ? "Completa le schede: l’elenco si aggiorna da solo." : "Tutti i nominativi hanno i dati richiesti."}
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-y">
          {problemi.map((p) => (
            <li key={p.riga.key} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <b>{p.riga.nome}</b>{p.riga.classe ? ` (${p.riga.classe})` : ""}
                <span className="block text-sm text-muted-foreground">{p.testo}</span>
              </span>
              {!p.omonimo && <Button size="sm" onClick={() => setAperta(p)}>{p.scheda ? "Completa scheda" : "Aggiungi"}</Button>}
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="ghost" onClick={onAnnulla}>Annulla</Button>
          <Button variant={problemi.length ? "outline" : "default"} onClick={onContinua}>{problemi.length ? "Apri lo stesso" : "Continua"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
