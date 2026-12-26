/* ==========================================================================
 * Titolo:         ControlloAnagrafica.tsx
 * Revisione:      02
 * Data revisione: 26/12/2026
 * Percorso:       src/features/registro/ControlloAnagrafica.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Se la scheda scelta è scritta diversamente, propone di correggere il nome.
 * ========================================================================== */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { chiaveClasse, chiaveNome } from "@/features/alunni/anagrafica";
import { SchedaAlunno } from "@/features/alunni/SchedaAlunno";
import type { Alunno } from "@/features/alunni/dati";
import type { Problema } from "./controllo";

type Props = {
  problemi: Problema<Alunno>[];
  anno: string;
  classeCorso: string;
  classi: readonly string[];
  onSalvato: () => void;
  /** Corregge il nome scritto nelle presenze con quello dell’anagrafica. */
  onRinomina: (vecchio: string, nuovo: string) => void;
  onContinua: () => void;
  onAnnulla: () => void;
};

export function ControlloAnagrafica({ problemi, anno, classeCorso, classi, onSalvato, onRinomina, onContinua, onAnnulla }: Props) {
  const [aperta, setAperta] = useState<Problema<Alunno> | null>(null);

  if (aperta) {
    const { riga, scheda } = aperta;
    const [cognome = "", ...nome] = riga.nome.split(" ");
    const classe = classi.find((c) => chiaveClasse(c) === chiaveClasse(riga.classe || classeCorso)) ?? "";
    return (
      <SchedaAlunno key={riga.key} alunno={scheda} anno={anno} classi={classi}
        iniziali={{ last_name: cognome, first_name: nome.join(" "), class_name: classe, fiscal_code: riga.cf ?? "" }}
        onClose={() => setAperta(null)} onSalvato={(_, salvato) => {
          setAperta(null);
          onSalvato();
          if (salvato.scelto && chiaveNome(salvato.nome) !== chiaveNome(riga.nome)
            && window.confirm(`Nel registro è scritto “${riga.nome}”, in anagrafica “${salvato.nome}”.\n\nCorreggo il nome nelle presenze? Senza correzione le presenze non vengono collegate alla scheda.`))
            onRinomina(riga.nome, salvato.nome);
        }} />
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
