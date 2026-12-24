/**
 * File:        CampiDate.tsx
 * Percorso:    src/features/date-previste/campi/CampiDate.tsx
 * Ultima mod.: 24/12/2026
 * Scopo:       Un campo data e un orario ufficiale (dalle/alle) e un'aula, facoltativi per ogni seduta del corso.
 */
import { useId } from "react";
import { Input } from "@/components/ui/input";

type Props = {
  sedute: number;
  date: readonly string[];
  onChange: (d: string[]) => void;
  /** Orario di ogni seduta, "HH:MM-HH:MM" (vuoto = non deciso). */
  orari: readonly string[];
  onOrariChange: (o: string[]) => void;
  /** Aula di ogni seduta (vuoto = non decisa). */
  aule: readonly string[];
  onAuleChange: (a: string[]) => void;
  /** Aule già usate, proposte mentre si scrive. */
  auleUsate?: readonly (string[] | null | undefined)[] | undefined;
};

export function CampiDate({ sedute, date, onChange, orari, onOrariChange, aule, onAuleChange, auleUsate = [] }: Props) {
  const idElenco = useId();
  const tutteAule = Array.from({ length: sedute }, (_, i) => aule[i] ?? "");
  const proposte = [...new Set(["Aula Magna", ...auleUsate.flatMap((a) => a ?? []).filter(Boolean)])];
  const tutte = Array.from({ length: sedute }, (_, i) => date[i] ?? "");
  const tuttiOrari = Array.from({ length: sedute }, (_, i) => orari[i] ?? "");
  const cambiaOrario = (i: number, parte: 0 | 1, valore: string) => {
    const [dalle = "", alle = ""] = (tuttiOrari[i] ?? "").split("-");
    const nuovo = parte === 0 ? [valore, alle] : [dalle, valore];
    onOrariChange(tuttiOrari.map((x, k) => (k === i ? (nuovo.some(Boolean) ? nuovo.join("-") : "") : x)));
  };
  return (
    <div className="space-y-3">
      {tutte.map((d, i) => {
        const [dalle = "", alle = ""] = (tuttiOrari[i] ?? "").split("-");
        const seduta = sedute > 1 ? ` ${i + 1}ª seduta` : "";
        return (
          <div key={i} className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-medium">{sedute > 1 ? `Data${seduta}` : "Data prevista"} (facoltativa)
              <Input type="date" className="mt-1" value={d} onChange={(e) => onChange(tutte.map((x, k) => (k === i ? e.target.value : x)))} />
            </label>
            <label className="text-sm font-medium">Dalle
              <Input type="time" aria-label={`Dalle${seduta}`} className="mt-1 w-32" value={dalle} onChange={(e) => cambiaOrario(i, 0, e.target.value)} />
            </label>
            <label className="text-sm font-medium">Alle
              <Input type="time" aria-label={`Alle${seduta}`} className="mt-1 w-32" value={alle} onChange={(e) => cambiaOrario(i, 1, e.target.value)} />
            </label>
            <label className="text-sm font-medium">{`Aula${seduta}`} (facoltativa)
              <Input list={idElenco} maxLength={60} className="mt-1" value={tutteAule[i]} onChange={(e) => onAuleChange(tutteAule.map((x, k) => (k === i ? e.target.value : x)))} />
            </label>
          </div>
        );
      })}
      <datalist id={idElenco}>{proposte.map((a) => <option key={a} value={a} />)}</datalist>
    </div>
  );
}
