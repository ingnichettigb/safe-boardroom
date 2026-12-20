/**
 * File:        SceltaCorso.tsx
 * Percorso:    src/features/registro/SceltaCorso.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Prima schermata del Registro: scelta tra corso Base e Specifico e classe e codice corso (letti dalla sessione e modificabili).
 */
import { useState } from "react";
import { BookOpen, Map } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CLASS_MAX, COURSE_CODE_MAX } from "@/lib/safeboard";
import { CORSI, type CorsoKind } from "./corsi";

export function SceltaCorso({ classeIniziale, codiceIniziale, onAvanti, onAula }: { classeIniziale: string; codiceIniziale: string; onAvanti: (kind: CorsoKind, classe: string, codiceCorso: string) => void; onAula: () => void }) {
  const [kind, setKind] = useState<CorsoKind | null>(null);
  const [classe, setClasse] = useState(classeIniziale);
  const [codiceCorso, setCodiceCorso] = useState(codiceIniziale);
  const [errore, setErrore] = useState("");

  const avanti = () => {
    if (!kind) { setErrore("Scegli il tipo di corso."); return; }
    if (!classe.trim()) { setErrore("Scrivi la classe (per esempio 4C LI)."); return; }
    if (!codiceCorso.replace(/#/g, "").trim()) { setErrore("Scrivi il codice del corso."); return; }
    onAvanti(kind, classe, codiceCorso);
  };

  return (
    <section className="mx-auto max-w-3xl px-6 py-8">
      <h1 className="font-display text-2xl font-bold">Registro corsi sicurezza</h1>
      <p className="mt-1 text-sm text-muted-foreground">Scegli il corso: vedrai e potrai modificare tutte le pagine prima di creare il PDF.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {(Object.keys(CORSI) as CorsoKind[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => { setKind(k); setErrore(""); }}
            className={`flex flex-col gap-2 rounded-xl border-2 p-5 text-left ${kind === k ? "border-primary bg-card" : "border-border"}`}
          >
            <BookOpen className="h-6 w-6" aria-hidden="true" />
            <span className="text-lg font-semibold">{CORSI[k].scelta}</span>
            <span className="text-sm text-muted-foreground">{CORSI[k].dettaglio}</span>
          </button>
        ))}
      </div>
      <div className="mt-6 grid max-w-xl gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="classe-registro">Classe</Label>
          <Input id="classe-registro" maxLength={CLASS_MAX} value={classe} placeholder="es. 4C LI" onChange={(e) => { setClasse(e.target.value); setErrore(""); }} onKeyDown={(e) => { if (e.key === "Enter") avanti(); }} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="codice-corso">Codice corso</Label>
          <Input id="codice-corso" maxLength={COURSE_CODE_MAX} value={codiceCorso} placeholder="es. 25-014" onChange={(e) => { setCodiceCorso(e.target.value); setErrore(""); }} onKeyDown={(e) => { if (e.key === "Enter") avanti(); }} />
          <p className="text-xs text-muted-foreground">Salvati sulla sessione: se li cambi, cambiano ovunque. Nel registro: codice sessione # codice corso.</p>
        </div>
      </div>
      {errore && <p role="alert" className="mt-2 text-sm text-destructive">{errore}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={avanti}>Apri anteprima</Button>
        <Button variant="outline" onClick={onAula}><Map className="h-4 w-4" /> Mappa aula con note riservate</Button>
      </div>
    </section>
  );
}
