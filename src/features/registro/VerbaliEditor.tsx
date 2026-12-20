/**
 * File:        VerbaliEditor.tsx
 * Percorso:    src/features/registro/VerbaliEditor.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Anteprima modificabile del Fascicolo del corso (9 pagine A4, la 5 in orizzontale) e PDF con la stampa del browser.
 */
import { useState } from "react";
import { ArrowLeft, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CORSI } from "./corsi";
import { PaginaDocenti, PaginaFascicolo, PaginaGuida, PaginaProgetto, PaginaVerbale } from "./PaginaVerbali";
import { nomeFileVerbali, VERBALI_PRINT_CSS, type DatiVerbali } from "./verbali";

const ZOOM = [0.5, 0.75, 1] as const;

export function VerbaliEditor({ iniziale, onIndietro }: { iniziale: DatiVerbali; onIndietro: () => void }) {
  const [dati, setDati] = useState<DatiVerbali>(iniziale);
  const [zoom, setZoom] = useState<number>(0.5);
  const set = (p: Partial<DatiVerbali>) => setDati((d) => ({ ...d, ...p }));
  const p = { dati, set };

  const pagine: { chiave: string; nome: string; corpo: React.ReactNode; orizzontale?: boolean }[] = [
    { chiave: "0", nome: "Pagina 0: copertina e indice", corpo: <PaginaFascicolo {...p} /> },
    { chiave: "1", nome: "Pagina 1: anagrafica partecipanti", corpo: <PaginaGuida {...p} n={1} titolo="ANAGRAFICA PARTECIPANTI" testo="vedi registro del corso" /> },
    { chiave: "2", nome: "Pagina 2: registro del corso", corpo: <PaginaGuida {...p} n={2} titolo="REGISTRO DEL CORSO" testo="vedi allegato" /> },
    { chiave: "3", nome: "Pagina 3: elenco docenti", corpo: <PaginaDocenti {...p} /> },
    { chiave: "4", nome: "Pagina 4: progetto formativo", corpo: <PaginaProgetto {...p} /> },
    { chiave: "5", nome: "Pagina 5: verbale della verifica finale (orizzontale)", orizzontale: true, corpo: <PaginaVerbale {...p} /> },
    { chiave: "6", nome: "Pagina 6: attestati", corpo: <PaginaGuida {...p} n={6} titolo="attestati" riga testo="vedi file allegato redatto per ogni singolo partecipante al corso" /> },
    { chiave: "7", nome: "Pagina 7: gradimento", corpo: <PaginaGuida {...p} n={7} titolo="GRADIMENTO" riga testo="vedi file allegato" /> },
    { chiave: "8", nome: "Pagina 8: test", corpo: <PaginaGuida {...p} n={8} titolo="TEST" riga testo="vedi file allegato" /> },
  ];

  const creaPdf = () => {
    // Il nome del PDF proposto dal browser è il titolo della pagina.
    const prima = document.title;
    document.title = nomeFileVerbali(dati);
    window.print();
    document.title = prima;
  };

  return (
    <main className="min-h-screen bg-muted/40">
      <style>{VERBALI_PRINT_CSS}</style>
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background px-6 py-3 print:hidden">
        <Button variant="secondary" onClick={onIndietro}>
          <ArrowLeft className="h-4 w-4" /> Cambia corso
        </Button>
        <div className="min-w-0">
          <p className="font-semibold">Verbali · {CORSI[dati.kind].scelta} · {dati.classe}</p>
          <p className="text-xs text-muted-foreground">
            Clicca sui testi per modificarli. Per il PDF: “Salva come PDF”, carta A4, margini nessuno, grafica di sfondo attiva. La pagina 5 esce in orizzontale da sola.
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {ZOOM.map((z) => (
            <Button key={z} size="sm" variant={zoom === z ? "default" : "outline"} aria-pressed={zoom === z} onClick={() => setZoom(z)}>
              {Math.round(z * 100)}%
            </Button>
          ))}
          <Button onClick={creaPdf}>
            <FileDown className="h-4 w-4" /> Crea PDF (A4)
          </Button>
        </div>
      </header>
      <div className="px-6 py-6 print:p-0">
        {pagine.map((pg, i) => (
          <div key={pg.chiave} className="mb-6 print:mb-0">
            <p className="mb-1 text-xs text-muted-foreground print:hidden">{pg.nome}</p>
            <div className="registro-wrap w-fit shadow-md" style={{ zoom }}>
              <div
                className={`registro-pagina overflow-hidden bg-white text-black ${pg.orizzontale ? "orizzontale h-[210mm] w-[297mm]" : "h-[297mm] w-[210mm]"}${i === pagine.length - 1 ? " ultima" : ""}`}
              >
                {pg.corpo}
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
