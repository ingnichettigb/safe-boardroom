/** Zona dove incollare le righe copiate da Excel, con anteprima prima di aggiungere. */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AlunnoRiga } from "@/features/alunni/importa";
import { leggiIncolla } from "./leggiIncolla";

export function IncollaExcel({ disabled, onAggiungi }: { disabled: boolean; onAggiungi: (alunni: AlunnoRiga[]) => Promise<boolean> }) {
  const [testo, setTesto] = useState("");
  const letto = testo.trim() ? leggiIncolla(testo) : null;
  const alunni = letto?.ok ? letto.alunni : [];

  return (
    <div className="space-y-2">
      <Textarea aria-label="Incolla da Excel" rows={5} wrap="off" className="font-mono text-xs" value={testo} onChange={(e) => setTesto(e.target.value)}
        placeholder="Incolla qui da Excel: Cognome, Nome, Classe, Codice fiscale, Luogo di nascita, Data di nascita" />
      {letto && !letto.ok && <p className="text-sm text-destructive">{letto.messaggio}</p>}
      {letto?.ok && (
        <>
          {letto.errori.map((e) => <p key={e.riga} className="text-sm text-destructive">Riga {e.riga}: {e.motivo}</p>)}
          {letto.doppioni > 0 && <p className="text-sm">Righe doppie unite: {letto.doppioni}</p>}
          <ul className="max-h-40 overflow-y-auto rounded-lg border text-xs">
            {alunni.map((a) => (
              <li key={a.fiscal_code} className="border-b px-3 py-1">
                <b>{a.last_name} {a.first_name}</b> · {a.class_name} · {a.fiscal_code} · {a.birth_place ?? "luogo mancante"} · {a.birth_date?.split("-").reverse().join("/") ?? "data mancante"}
              </li>
            ))}
          </ul>
          <Button disabled={disabled || !alunni.length} onClick={() => { void onAggiungi(alunni).then((ok) => { if (ok) setTesto(""); }); }}>
            Aggiungi {alunni.length} nomi{letto.errori.length ? ` (${letto.errori.length} righe scartate)` : ""}
          </Button>
        </>
      )}
    </div>
  );
}
