/**
 * File:        RegistroEditor.tsx
 * Percorso:    src/features/registro/RegistroEditor.tsx
 * Ultima mod.: 23/12/2026
 * Scopo:       Anteprima modificabile delle pagine A4 verticali (copertina, registro, argomenti, mappa aula) e PDF con la stampa del browser.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileDown } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { Occupant } from "@/features/presenze/aula";
import { PaginaArgomenti, PaginaCopertina } from "./PaginaCopertina";
import { PaginaAssenti } from "./PaginaAssenti";
import { usePagineGradimento, type SceltaStampa } from "@/features/gradimento/pagine";
import { sessionDateLabel } from "./registro";
import { PaginaElenco, PaginaOre } from "./PaginaRegistro";
import { RegistroDocumento } from "./RegistroDocumento";
import {
  CORSI,
  MAX_ALUNNI,
  sincronizzaArgomenti,
  rimuoviArgomentoExtra,
  nFogli,
  type Blocco,
  type DatiRegistro,
  type Riga,
} from "./corsi";
import { REGISTRO_PRINT_A4_CSS } from "./registro";

const ZOOM = [0.5, 0.75, 1] as const;

export type DatiAula = {
  code: string;
  title: string | null;
  classeCorso?: string | undefined;
  createdAt: string;
  hidden: readonly string[];
  people: readonly Occupant[];
};

export function RegistroEditor({
  iniziale,
  alunniTotali,
  aule,
  gradimentoId,
  onIndietro,
}: {
  iniziale: DatiRegistro;
  alunniTotali: number;
  /** Una mappa aula per seduta (1 per il Base, 2 per lo Specifico). */
  aule: readonly DatiAula[];
  /** Seduta di cui allegare il gradimento (la seconda per lo Specifico). */
  gradimentoId?: string | undefined;
  onIndietro: () => void;
}) {
  const [gradimento, setGradimento] = useState<SceltaStampa>("no");
  const ultima = aule.at(-1);
  const pagineGradimento = usePagineGradimento(gradimentoId, { code: ultima?.code ?? "", classe: ultima?.classeCorso, data: ultima ? sessionDateLabel(ultima.createdAt) : "" }, gradimento);
  const [dati, setDati] = useState<DatiRegistro>(iniziale);
  const [zoom, setZoom] = useState<number>(0.75);
  const def = CORSI[dati.kind];
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Serializza gli aggiornamenti: il testo più recente non può essere sovrascritto da una richiesta precedente.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const unsaved = useRef(new Map<string, string>());
  const blocked = pending > 0 || failed || busy;
  useEffect(() => {
    if (!blocked) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [blocked]);
  const salvaTesto = (id: string, text: string) => {
    unsaved.current.set(id, text);
    setPending((n) => n + 1);
    queue.current = queue.current.then(async () => {
      try {
        const { data, error } = await supabase.from("course_extra_topics").update({ text }).eq("id", id).select("id");
        if (error || data?.length !== 1) throw new Error("Salvataggio non riuscito");
        if (unsaved.current.get(id) === text) unsaved.current.delete(id);
      } catch {
        toast.error("Argomento non salvato: premi Riprova salvataggio prima di uscire.");
      } finally {
        setFailed(unsaved.current.size > 0);
        setPending((n) => n - 1);
      }
    });
  };

  const set = (p: Partial<DatiRegistro>) => setDati((d) => ({ ...d, ...p }));
  const setRiga = (i: number, p: Partial<Riga>) =>
    setDati((d) => {
      const righe = [...d.righe];
      while (righe.length <= i) righe.push({ nome: "", classe: null });
      righe[i] = { ...(righe[i] as Riga), ...p };
      return { ...d, righe };
    });
  const setBlocco = (i: number, p: Partial<Blocco>) =>
    setDati((d) => {
      const blocchi = d.blocchi.map((b, k) => (k === i ? { ...b, ...p } : b));
      // Gli argomenti spuntati nelle ore si spuntano da soli anche nell'elenco degli argomenti.
      return { ...d, blocchi, argomenti: sincronizzaArgomenti(d.argomenti, blocchi) };
    });
  const setArgomento = (n: number, p: { testo?: string }) => {
    const arg = dati.argomenti.find((a) => a.n === n);
    const patch = arg?.extraId && p.testo !== undefined ? { testo: p.testo.slice(0, 500) } : p;
    setDati((d) => ({ ...d, argomenti: d.argomenti.map((a) => a.n === n ? { ...a, ...patch } : a) }));
    if (arg?.extraId && patch.testo !== undefined) salvaTesto(arg.extraId, patch.testo);
  };
  const aggiungiArgomento = async () => {
    if (blocked) return;
    setBusy(true);
    try {
      const { data: last, error: readError } = await supabase.from("course_extra_topics").select("sort_order").eq("course_kind", dati.kind).order("sort_order", { ascending: false }).limit(1);
      if (readError) throw readError;
      const { data, error } = await supabase.from("course_extra_topics")
        .insert({ course_kind: dati.kind, sort_order: (last?.[0]?.sort_order ?? 0) + 1, text: "" }).select("id, text").single();
      if (error || !data) throw error;
      setDati((d) => ({ ...d, argomenti: [...d.argomenti, { n: d.argomenti.length + 1, testo: data.text, trattato: false, extraId: data.id }] }));
    } catch { toast.error("Non è stato possibile aggiungere l’argomento: riprova."); }
    finally { setBusy(false); }
  };
  const rimuoviArgomento = async (n: number) => {
    const arg = dati.argomenti.find((a) => a.n === n);
    if (blocked || !arg?.extraId || !window.confirm(`Rimuovere l’argomento ${n} anche dai prossimi registri di questo tipo di corso?`)) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.from("course_extra_topics").delete().eq("id", arg.extraId).select("id");
      if (error || data?.length !== 1) throw error;
      setDati((d) => rimuoviArgomentoExtra(d, n));
    } catch { toast.error("Non è stato possibile rimuovere l’argomento: riprova."); }
    finally { setBusy(false); }
  };

  const fogli = nFogli(dati.kind);
  const parti = Array.from({ length: fogli }, (_, k) => k);
  const pagine: { chiave: string; nome: string; corpo: React.ReactNode; libera?: boolean }[] = [
    {
      chiave: "cop",
      nome: "Copertina (pagina 1)",
      corpo: <PaginaCopertina dati={dati} set={set} />,
    },
    ...parti.flatMap((k) => [
      {
        chiave: `e${k}`,
        nome: fogli > 1 ? `Registro, parte ${k + 1}: elenco alunni` : "Registro: elenco alunni",
        corpo: <PaginaElenco dati={dati} parte={k} set={set} setRiga={setRiga} />,
      },
      {
        chiave: `o${k}`,
        nome: fogli > 1 ? `Registro, parte ${k + 1}: ore di lezione` : "Registro: ore di lezione",
        corpo: <PaginaOre dati={dati} parte={k} set={set} setBlocco={setBlocco} />,
      },
    ]),
    {
      chiave: "arg",
      nome: "Argomenti del corso (ultima pagina del registro)",
      corpo: <PaginaArgomenti dati={dati} set={set} setArgomento={setArgomento} onAggiungiArgomento={() => void aggiungiArgomento()} onRimuoviArgomento={(n) => void rimuoviArgomento(n)} busy={blocked} />,
    },
    ...aule.map((aula, k) => ({
      chiave: `aula${k}`,
      nome: aule.length > 1 ? `Mappa aula, seduta ${k + 1} (come rilevata in Presenze)` : "Mappa aula con cattedra e alunni (come rilevata in Presenze)",
      libera: true,
      corpo: (
        <RegistroDocumento
          a4
          code={aula.code}
          title={aula.title}
          classeCorso={aula.classeCorso}
          createdAt={aula.createdAt}
          hidden={aula.hidden}
          people={aula.people}
          withNotes={false}
        />
      ),
    })),
    ...(dati.nSedute === 2 || dati.assenti.some((a) => a.trim())
      ? [{ chiave: "assenti", nome: "Foglio assenti (in aggiunta)", corpo: <PaginaAssenti dati={dati} set={set} /> }]
      : []),
    ...pagineGradimento,
  ];

  return (
    <main className="min-h-screen bg-muted/40">
      <style>{REGISTRO_PRINT_A4_CSS}</style>
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background px-6 py-3 print:hidden">
        <Button variant="secondary" disabled={blocked} onClick={onIndietro}>
          <ArrowLeft className="h-4 w-4" /> Cambia corso
        </Button>
        <div className="min-w-0">
          <p className="font-semibold">
            {def.scelta} · {dati.classe}
          </p>
          <p className="text-xs text-muted-foreground">
            Clicca sui testi per modificarli. Per il PDF: “Salva come PDF”, carta A4, verticale,
            margini nessuno, grafica di sfondo attiva.
          </p>
        </div>
        <p role="status" className="text-xs print:hidden">{pending > 0 || busy ? "Salvataggio argomenti…" : failed ? "Argomenti non salvati" : "Argomenti aggiuntivi salvati"}</p>
        {failed && pending === 0 && <Button variant="outline" onClick={() => { for (const [id, text] of unsaved.current) salvaTesto(id, text); }}>Riprova salvataggio</Button>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {ZOOM.map((z) => (
            <Button
              key={z}
              size="sm"
              variant={zoom === z ? "default" : "outline"}
              aria-pressed={zoom === z}
              onClick={() => setZoom(z)}
            >
              {Math.round(z * 100)}%
            </Button>
          ))}
          <select aria-label="Allega gradimento" className="h-9 rounded-md border bg-background px-2 text-sm" value={gradimento} onChange={(e) => setGradimento(e.target.value as SceltaStampa)}>
            <option value="no">Senza gradimento</option>
            <option value="sintesi">Gradimento: solo sintesi</option>
            <option value="schede">Gradimento: sintesi e schede</option>
          </select>
          <Button disabled={blocked} onClick={() => window.print()}>
            <FileDown className="h-4 w-4" /> Crea PDF (A4)
          </Button>
        </div>
      </header>
      {alunniTotali > MAX_ALUNNI && (
        <p role="alert" className="border-b bg-warning/20 px-6 py-2 text-sm print:hidden">
          Gli alunni registrati sono {alunniTotali}: il registro ne contiene al massimo {MAX_ALUNNI}
          , sono stati inseriti i primi {MAX_ALUNNI} in ordine alfabetico.
        </p>
      )}
      <div className="px-6 py-6 print:p-0">
        {pagine.map((p) => (
          <div key={p.chiave} className="mb-6 print:mb-0">
            <p className="mb-1 text-xs text-muted-foreground print:hidden">{p.nome}</p>
            <div className="registro-wrap w-fit shadow-md" style={{ zoom }}>
              <div
                className={
                  p.libera
                    ? "w-[210mm] bg-white text-black"
                    : "registro-pagina h-[297mm] w-[210mm] overflow-hidden bg-white text-black"
                }
              >
                {p.corpo}
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
