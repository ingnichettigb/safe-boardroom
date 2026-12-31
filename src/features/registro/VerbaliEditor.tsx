/* ==========================================================================
 * Titolo:         VerbaliEditor.tsx
 * Revisione:      03
 * Data revisione: 31/12/2026
 * Percorso:       src/features/registro/VerbaliEditor.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Elenco delle pagine spostato in pagine-verbali.tsx, condiviso con il PDF unico.
 *                 31/12/2026: firma del formatore.
 * ========================================================================== */
import { useState } from "react";
import { FinestraFirma } from "@/features/firma/FinestraFirma";
import { useFirmaStampa } from "@/features/firma/use-firma-stampa";
import { ArrowLeft, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { confermaStampa } from "./avviso-stampa";
import { CORSI } from "./corsi";
import { pagineVerbali } from "./pagine-verbali";
import { nomeFileVerbali, VERBALI_PRINT_CSS, type DatiVerbali } from "./verbali";

const ZOOM = [0.5, 0.75, 1] as const;

export function VerbaliEditor({
  iniziale,
  sessionId,
  onIndietro,
}: {
  iniziale: DatiVerbali;
  /** Prima seduta del corso: serve per la firma. */
  sessionId: string;
  onIndietro: () => void;
}) {
  const firma = useFirmaStampa(sessionId);
  const [dati, setDati] = useState<DatiVerbali>(iniziale);
  const [zoom, setZoom] = useState<number>(0.5);
  const set = (p: Partial<DatiVerbali>) => setDati((d) => ({ ...d, ...p }));
  const pagine = pagineVerbali(dati, set, firma.firma);

  const creaPdf = () => {
    if (!confermaStampa()) return;
    firma.richiedi(stampaVerbali);
  };
  const stampaVerbali = () => {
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
            Clicca sui testi per modificarli. Per il PDF: “Salva come PDF”, carta A4, margini nessuno, grafica di sfondo attiva.
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {ZOOM.map((z) => (
            <Button key={z} size="sm" variant={zoom === z ? "default" : "outline"} aria-pressed={zoom === z} onClick={() => setZoom(z)}>
              {Math.round(z * 100)}%
            </Button>
          ))}
          <Button variant="ghost" onClick={firma.apri}>
            {firma.firma ? "Sostituisci firma" : "Firma del formatore"}
          </Button>
          <Button onClick={creaPdf}>
            <FileDown className="h-4 w-4" /> Crea PDF (A4)
          </Button>
        </div>
      </header>
      <FinestraFirma {...firma.finestra} />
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
