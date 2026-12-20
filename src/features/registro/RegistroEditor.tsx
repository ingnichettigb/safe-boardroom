/**
 * File:        RegistroEditor.tsx
 * Percorso:    src/features/registro/RegistroEditor.tsx
 * Ultima mod.: 20/12/2026
 * Scopo:       Anteprima modificabile delle pagine A3 (registro + copertina) e creazione del PDF con la stampa del browser.
 */
import { useState } from "react";
import { ArrowLeft, FileDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaginaCopertina } from "./PaginaCopertina";
import { PaginaRegistro } from "./PaginaRegistro";
import { CORSI, MAX_ALUNNI, impostaTrattato, nFogli, type Blocco, type DatiRegistro, type Riga } from "./corsi";
import { REGISTRO_PRINT_A3_CSS } from "./registro";

const ZOOM = [0.5, 0.75, 1] as const;

export function RegistroEditor({ iniziale, alunniTotali, onIndietro }: { iniziale: DatiRegistro; alunniTotali: number; onIndietro: () => void }) {
  const [dati, setDati] = useState<DatiRegistro>(iniziale);
  const [zoom, setZoom] = useState<number>(0.5);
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
    setDati((d) => ({ ...d, blocchi: d.blocchi.map((b, k) => (k === i ? { ...b, ...p } : b)) }));
  const setArgomento = (n: number, p: { testo?: string; trattato?: boolean }) =>
    setDati((d) => ({
      ...d,
      argomenti: d.argomenti.map((a) => (a.n === n ? { ...a, ...p } : a)),
      blocchi: p.trattato === undefined ? d.blocchi : impostaTrattato(d.blocchi, n, p.trattato),
    }));

  const fogli = nFogli(dati.kind);
  const pagine: { chiave: string; nome: string; corpo: React.ReactNode }[] = [
    { chiave: "r0", nome: fogli > 1 ? "Registro, parte 1" : "Registro", corpo: <PaginaRegistro dati={dati} parte={0} set={set} setRiga={setRiga} setBlocco={setBlocco} /> },
    { chiave: "cop", nome: "Copertina (fronte a destra, retro con gli argomenti a sinistra)", corpo: <PaginaCopertina dati={dati} set={set} setArgomento={setArgomento} /> },
    ...Array.from({ length: fogli - 1 }, (_, k) => ({
      chiave: `r${k + 1}`,
      nome: `Registro, parte ${k + 2}`,
      corpo: <PaginaRegistro dati={dati} parte={k + 1} set={set} setRiga={setRiga} setBlocco={setBlocco} />,
    })),
  ];

  return (
    <main className="min-h-screen bg-muted/40">
      <style>{REGISTRO_PRINT_A3_CSS}</style>
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background px-6 py-3 print:hidden">
        <Button variant="secondary" onClick={onIndietro}><ArrowLeft className="h-4 w-4" /> Cambia corso</Button>
        <div className="min-w-0">
          <p className="font-semibold">{def.scelta} · {dati.classe}</p>
          <p className="text-xs text-muted-foreground">Clicca sui testi per modificarli. Per il PDF: “Salva come PDF”, carta A3, orizzontale, margini nessuno, grafica di sfondo attiva.</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {ZOOM.map((z) => (
            <Button key={z} size="sm" variant={zoom === z ? "default" : "outline"} aria-pressed={zoom === z} onClick={() => setZoom(z)}>{Math.round(z * 100)}%</Button>
          ))}
          <Button onClick={() => window.print()}><FileDown className="h-4 w-4" /> Crea PDF (A3)</Button>
        </div>
      </header>
      {alunniTotali > MAX_ALUNNI && (
        <p role="alert" className="border-b bg-warning/20 px-6 py-2 text-sm print:hidden">
          Gli alunni registrati sono {alunniTotali}: il registro ne contiene al massimo {MAX_ALUNNI}, sono stati inseriti i primi {MAX_ALUNNI} in ordine alfabetico.
        </p>
      )}
      <div className="px-6 py-6 print:p-0">
        {pagine.map((p) => (
          <div key={p.chiave} className="mb-6 print:mb-0">
            <p className="mb-1 text-xs text-muted-foreground print:hidden">{p.nome}</p>
            <div className="registro-wrap w-fit shadow-md" style={{ zoom }}>
              <div className="registro-pagina h-[297mm] w-[420mm] overflow-hidden bg-white text-black">{p.corpo}</div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
