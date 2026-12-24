/* ==========================================================================
 * Titolo:         SceltaCorso.tsx
 * Revisione:      02
 * Data revisione: 24/12/2026
 * Percorso:       src/features/registro/SceltaCorso.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Pulsante per il PDF unico Registro + Verbali.
 * ========================================================================== */
import { useState } from "react";
import { BookOpen, Files, FileText, Map } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CLASS_MAX, COURSE_CODE_MAX } from "@/lib/safeboard";
import { normalizzaAnno } from "@/features/alunni/anagrafica";
import { CORSI, type CorsoKind } from "./corsi";

export function SceltaCorso({ classeIniziale, codiceIniziale, annoIniziale, kindFisso = null, onAvanti, onVerbali, onFascicolo, onAula }: { classeIniziale: string; codiceIniziale: string; annoIniziale: string; /** Tipo già dichiarato alla creazione della sessione: non si sceglie di nuovo. */ kindFisso?: CorsoKind | null; onAvanti: (kind: CorsoKind, classe: string, codiceCorso: string, anno: string, tuttaLaClasse: boolean) => void; onVerbali: (kind: CorsoKind, classe: string, codiceCorso: string, anno: string, tuttaLaClasse: boolean) => void; onFascicolo: typeof onAvanti; onAula: () => void }) {
  const [kind, setKind] = useState<CorsoKind | null>(kindFisso);
  const [classe, setClasse] = useState(classeIniziale);
  const [codiceCorso, setCodiceCorso] = useState(codiceIniziale);
  const [anno, setAnno] = useState(annoIniziale);
  const [tutta, setTutta] = useState(false);
  const [errore, setErrore] = useState("");

  const procedi = (vai: typeof onAvanti) => {
    if (!kind) { setErrore("Scegli il tipo di corso."); return; }
    if (!classe.trim()) { setErrore("Scrivi la classe (per esempio 4C LI)."); return; }
    if (!codiceCorso.replace(/#/g, "").trim()) { setErrore("Scrivi il codice del corso."); return; }
    const annoOk = normalizzaAnno(anno);
    if (!annoOk) { setErrore("Scrivi l'anno scolastico (per esempio 2026/2027): ogni anno le classi cambiano nome."); return; }
    vai(kind, classe, codiceCorso, annoOk, tutta);
  };
  const avanti = () => procedi(onAvanti);
  const verbali = () => procedi(onVerbali);

  return (
    <section className="mx-auto max-w-3xl px-6 py-8">
      <h1 className="font-display text-2xl font-bold">Registro corsi sicurezza</h1>
      <p className="mt-1 text-sm text-muted-foreground">Scegli il corso: vedrai e potrai modificare tutte le pagine prima di creare il PDF.</p>
      {kindFisso && (
        <div className="mt-6 flex items-start gap-3 rounded-xl border-2 border-primary bg-card p-5">
          <BookOpen className="h-6 w-6" aria-hidden="true" />
          <div>
            <p className="text-lg font-semibold">{CORSI[kindFisso].scelta}</p>
            <p className="text-sm text-muted-foreground">{CORSI[kindFisso].dettaglio}{CORSI[kindFisso].sedute > 1 ? ` · ${CORSI[kindFisso].sedute} sedute, ognuna con le sue presenze` : ""}</p>
            <p className="mt-1 text-xs text-muted-foreground">Dichiarato alla creazione della sessione.</p>
          </div>
        </div>
      )}
      <div className={`mt-6 grid gap-4 sm:grid-cols-2 ${kindFisso ? "hidden" : ""}`}>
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
          <Input id="codice-corso" maxLength={COURSE_CODE_MAX} readOnly={/_S\d+$/.test(codiceIniziale)} value={codiceCorso} placeholder="es. 25-014" onChange={(e) => { setCodiceCorso(e.target.value); setErrore(""); }} onKeyDown={(e) => { if (e.key === "Enter") avanti(); }} />
          <p className="text-xs text-muted-foreground">Salvati sulla sessione: se li cambi, cambiano ovunque. Nel registro: codice sessione # codice corso.</p>
        </div>
      </div>
      <div className="mt-4 max-w-xl space-y-3">
        <div className="space-y-2">
          <Label htmlFor="anno-registro">Anno scolastico</Label>
          <Input id="anno-registro" className="max-w-40" maxLength={9} value={anno} placeholder="es. 2026/2027" onChange={(e) => { setAnno(e.target.value); setErrore(""); }} onKeyDown={(e) => { if (e.key === "Enter") avanti(); }} />
          <p className="text-xs text-muted-foreground">Serve a trovare gli alunni della classe nell'anagrafica caricata da Excel.</p>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={tutta} onChange={(e) => setTutta(e.target.checked)} />
          <span>Nell'elenco del registro metti tutta la classe dall'anagrafica, anche chi non ha registrato la presenza.</span>
        </label>
      </div>
      {errore && <p role="alert" className="mt-2 text-sm text-destructive">{errore}</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={avanti}>Apri anteprima</Button>
        <Button variant="outline" onClick={verbali}><FileText className="h-4 w-4" /> Verbali – vedi allegati</Button>
        <Button variant="outline" onClick={() => procedi(onFascicolo)}><Files className="h-4 w-4" /> Registro + Verbali in un PDF</Button>
        <Button variant="outline" onClick={onAula}><Map className="h-4 w-4" /> Mappa aula con note riservate</Button>
      </div>
    </section>
  );
}
