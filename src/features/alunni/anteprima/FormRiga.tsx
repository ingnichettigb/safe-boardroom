/** Aggiunge, modifica o corregge una persona dell'anteprima (nulla viene salvato qui). */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validaScheda, type SchedaForm } from "../scheda";
import type { AlunnoRiga } from "../importa";

const CAMPI: [keyof SchedaForm, string][] = [["last_name", "Cognome"], ["first_name", "Nome"], ["class_name", "Classe o qualifica"], ["fiscal_code", "Codice fiscale"], ["birth_place", "Nato a"], ["birth_date", "Il (gg/mm/aaaa)"], ["sex", "Sesso (M/F)"]];

export function FormRiga({ iniziale, anno, onSalva, onAnnulla }: { iniziale: Partial<SchedaForm>; anno: string; onSalva: (r: AlunnoRiga) => void; onAnnulla: () => void }) {
  const [f, setF] = useState<SchedaForm>({ school_year: anno, class_name: "", last_name: "", first_name: "", fiscal_code: "", birth_place: "", birth_date: "", sex: "", ...iniziale });
  const [errore, setErrore] = useState("");
  const salva = () => {
    const v = validaScheda({ ...f, school_year: anno, sex: (f.sex.toUpperCase() as SchedaForm["sex"]) });
    if (v.ok) onSalva(v.riga);
    else setErrore(Object.entries(v.errori).map(([k, m]) => `${CAMPI.find(([c]) => c === k)?.[1] ?? k}: ${m}`).join(" · "));
  };
  return (
    <form className="grid gap-2 rounded-lg border-2 border-primary p-3 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); salva(); }}>
      {CAMPI.map(([k, label]) => (
        <label key={k} className="text-xs">{label}
          <Input value={f[k]} onChange={(e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErrore(""); }} />
        </label>
      ))}
      <div className="flex items-end gap-2">
        <Button type="submit" size="sm">OK</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onAnnulla}>Annulla</Button>
      </div>
      {errore && <p role="alert" className="text-xs text-destructive sm:col-span-4">{errore}</p>}
    </form>
  );
}
