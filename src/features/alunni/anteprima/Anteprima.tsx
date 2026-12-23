/** Elenco completo prima dell'importazione: ricerca, classi, aggiungi, modifica, togli, correggi righe scartate. */
import { useState } from "react";
import { Pencil, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { chiaveTesto } from "../anagrafica";
import { perClasse, type AlunnoRiga, type ErroreRiga } from "../importa";
import { FormRiga } from "./FormRiga";

type Modifica = { riga?: AlunnoRiga; scarto?: ErroreRiga };
type Props = { alunni: AlunnoRiga[]; scarti: ErroreRiga[]; anno: string; onAlunni: (a: AlunnoRiga[]) => void; onScarti: (s: ErroreRiga[]) => void };
const PAGINA = 100;

export function Anteprima({ alunni, scarti, anno, onAlunni, onScarti }: Props) {
  const [cerca, setCerca] = useState("");
  const [classe, setClasse] = useState("");
  const [pagina, setPagina] = useState(0);
  const [mostraCf, setMostraCf] = useState(false);
  const [mod, setMod] = useState<Modifica | null>(null);
  const k = chiaveTesto(cerca);
  const visibili = alunni.filter((a) => (!classe || a.class_name === classe) && (!k || chiaveTesto(`${a.last_name} ${a.first_name} ${a.fiscal_code}`).includes(k)));
  const pagine = Math.max(1, Math.ceil(visibili.length / PAGINA));
  const p = Math.min(pagina, pagine - 1);

  const salva = (r: AlunnoRiga) => {
    const altro = alunni.find((a) => a.fiscal_code === r.fiscal_code && a !== mod?.riga);
    if (altro && !window.confirm(`Codice fiscale già presente: ${altro.last_name} ${altro.first_name} (${altro.class_name}). Sostituire?`)) return;
    const base = alunni.filter((a) => a !== mod?.riga && a !== altro);
    onAlunni([{ ...r, school: mod?.riga?.school ?? r.school }, ...base]);
    if (mod?.scarto) onScarti(scarti.filter((s) => s !== mod.scarto));
    setMod(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Cerca" placeholder="Cerca" className="max-w-52" value={cerca} onChange={(e) => { setCerca(e.target.value); setPagina(0); }} />
        <select aria-label="Classe" className="h-10 rounded-md border border-input bg-background px-2 text-sm" value={classe} onChange={(e) => { setClasse(e.target.value); setPagina(0); }}>
          <option value="">Tutte le classi ({alunni.length})</option>
          {perClasse(alunni).map((c) => <option key={c.classe} value={c.classe}>{c.classe} ({c.n})</option>)}
        </select>
        <Button variant="ghost" size="sm" onClick={() => setMostraCf(!mostraCf)}>{mostraCf ? "Nascondi" : "Mostra"} CF</Button>
        <Button variant="outline" size="sm" onClick={() => setMod({})}><UserPlus className="h-4 w-4" /> Aggiungi</Button>
      </div>
      {mod && <FormRiga key={mod.riga?.fiscal_code ?? mod.scarto?.riga ?? "nuovo"} anno={anno} onSalva={salva} onAnnulla={() => setMod(null)}
        iniziale={mod.scarto?.dati ?? (mod.riga ? { ...mod.riga, birth_place: mod.riga.birth_place ?? "", birth_date: mod.riga.birth_date?.split("-").reverse().join("/") ?? "", sex: mod.riga.sex ?? "" } : {})} />}
      {scarti.length > 0 && (
        <ul className="max-h-32 overflow-y-auto rounded-lg border border-destructive/50 p-2 text-xs">
          {scarti.map((s, i) => (
            <li key={i} className="flex items-center gap-2 py-0.5">
              <span className="flex-1">Riga {s.riga} · {s.dati.last_name} {s.dati.first_name}: <span className="text-destructive">{s.motivo}</span></span>
              <Button size="sm" variant="outline" onClick={() => setMod({ scarto: s })}>Correggi</Button>
            </li>
          ))}
        </ul>
      )}
      <div className="max-h-72 overflow-auto rounded-lg border">
        <table className="w-full whitespace-nowrap text-sm">
          <thead><tr className="border-b text-left">{["Cognome", "Nome", "Classe", "Codice fiscale", "Nato a", "Il", ""].map((h) => <th key={h} className="p-1.5">{h}</th>)}</tr></thead>
          <tbody>
            {visibili.slice(p * PAGINA, (p + 1) * PAGINA).map((a) => (
              <tr key={a.fiscal_code} className="border-b">
                <td className="p-1.5">{a.last_name}</td><td className="p-1.5">{a.first_name}</td><td className="p-1.5">{a.class_name}</td>
                <td className="p-1.5 font-mono text-xs">{mostraCf ? a.fiscal_code : `${a.fiscal_code.slice(0, 6)}••••••••••`}</td>
                <td className="p-1.5">{a.birth_place ?? "—"}</td><td className="p-1.5">{a.birth_date?.split("-").reverse().join("/") ?? "—"}</td>
                <td className="text-right">
                  <Button variant="ghost" size="icon" aria-label={`Modifica ${a.last_name} ${a.first_name}`} onClick={() => setMod({ riga: a })}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label={`Togli ${a.last_name} ${a.first_name}`} onClick={() => { onAlunni(alunni.filter((x) => x !== a)); setMod(null); }}><Trash2 className="h-4 w-4" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagine > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Button size="sm" variant="outline" disabled={p === 0} onClick={() => setPagina(p - 1)}>Indietro</Button>
          Pagina {p + 1} di {pagine}
          <Button size="sm" variant="outline" disabled={p === pagine - 1} onClick={() => setPagina(p + 1)}>Avanti</Button>
        </div>
      )}
    </div>
  );
}
