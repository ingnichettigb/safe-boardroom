/**
 * File:        RegistroEditor.tsx
 * Percorso:    src/features/registro/RegistroEditor.tsx
 * Ultima mod.: 22/12/2026
 * Scopo:       Anteprima modificabile delle pagine A4 verticali (copertina, registro, argomenti, mappa aula) e PDF con la stampa del browser.
 */
import { useState } from "react";
import { ArrowLeft, FileDown } from "lucide-react";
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
  const setArgomento = (n: number, p: { testo?: string }) =>
    setDati((d) => ({ ...d, argomenti: d.argomenti.map((a) => (a.n === n ? { ...a, ...p } : a)) }));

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
      corpo: <PaginaArgomenti dati={dati} set={set} setArgomento={setArgomento} />,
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
        <Button variant="secondary" onClick={onIndietro}>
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
          <Button onClick={() => window.print()}>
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
