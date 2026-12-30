/* File: Archivia.tsx | Percorso: src/features/archivio/Archivia.tsx | 30/12/2026
 * Scopo: tasto «Archivia» sul corso e «Archivia tutti gli svolti», con avviso sugli assenti. */
import { useState } from "react";
import { Archive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { classCourseLabel } from "@/lib/safeboard";
import { useArchivia, useDati } from "./dati";
import { corsoSvolto, daRecuperare, idCorso, sedute, type Dati, type Session } from "./logica";

const nomi = (s: Session, d: Dati) => [...new Set(daRecuperare(s, d).map((v) => v.nome))];

function Elenco({ corsi, dati, onChiudi }: { corsi: Session[]; dati: Dati; onChiudi: () => void }) {
  const archivia = useArchivia();
  const [esclusi, setEsclusi] = useState<string[]>([]);
  const scelti = corsi.filter((s) => !esclusi.includes(s.id));
  return (
    <AlertDialog open onOpenChange={(o) => { if (!o) onChiudi(); }}>
      <AlertDialogContent className="max-h-[85vh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Archiviare {corsi.length === 1 ? "il corso" : "i corsi svolti"}?</AlertDialogTitle>
          <AlertDialogDescription>Restano consultabili e modificabili nell'Archivio.</AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="space-y-2 text-sm">
          {corsi.map((s) => {
            const assenti = nomi(s, dati);
            return (
              <li key={s.id}>
                <label className="flex gap-2 font-semibold">
                  <input type="checkbox" checked={!esclusi.includes(s.id)} onChange={(e) => setEsclusi((v) => e.target.checked ? v.filter((x) => x !== s.id) : [...v, s.id])} />
                  {classCourseLabel(s) || s.code} ({s.code})
                </label>
                {assenti.length > 0 && <p className="text-destructive">⚠ {assenti.length} assenti da recuperare: {assenti.join(", ")}</p>}
              </li>
            );
          })}
        </ul>
        <AlertDialogFooter>
          <AlertDialogCancel>Annulla</AlertDialogCancel>
          <AlertDialogAction disabled={!scelti.length} onClick={() => { void archivia(scelti.flatMap((s) => sedute(s, dati.sessioni).map((x) => x.id)), true); }}>
            {scelti.some((s) => nomi(s, dati).length) ? "Archivia lo stesso" : "Archivia"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function PulsanteArchivia({ s }: { s: Session }) {
  const dati = useDati().data;
  const [apri, setApri] = useState(false);
  if (!dati || !corsoSvolto(s, dati)) return null;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setApri(true)}><Archive className="h-4 w-4" /> Archivia</Button>
      {apri && <Elenco corsi={[s]} dati={dati} onChiudi={() => setApri(false)} />}
    </>
  );
}

export function ArchiviaSvolti() {
  const dati = useDati().data;
  const [apri, setApri] = useState(false);
  if (!dati) return null;
  const corsi = new Map(dati.sessioni.filter((s) => !s.deleted_at && !s.archived_at && corsoSvolto(s, dati)).map((s) => [idCorso(s), s]));
  return (
    <>
      <Button variant="outline" size="sm" disabled={!corsi.size} onClick={() => setApri(true)}><Archive className="h-4 w-4" /> Archivia tutti gli svolti</Button>
      {apri && <Elenco corsi={[...corsi.values()]} dati={dati} onChiudi={() => setApri(false)} />}
    </>
  );
}
