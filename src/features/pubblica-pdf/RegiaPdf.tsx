/**
 * File: RegiaPdf.tsx
 * Percorso: src/features/pubblica-pdf/RegiaPdf.tsx
 * Ultima modifica: 2026-12-27
 * Revisione: 07
 * Scopo: regia privata: caricamento PDF, comandi, Congela e Oscura; barre di scorrimento per il telefono
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, EyeOff, Maximize, MonitorUp, MoveHorizontal, Smartphone, Snowflake, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { apriSuSecondoSchermo } from "@/lib/secondo-schermo";
import { Pagine, useDocumento, useMisura } from "./Pagine";
import { Freccia } from "./Freccia";
import { PannelloQr } from "./PannelloQr";
import { applicaScorrimento, calcolaBarre, SENZA_BARRE, useTelecomando } from "./telecomando";
import { canale, impagina, limita, type Messaggio, type Punto, type Vista } from "./sync";

export function RegiaPdf() {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-background" />;
  if (!user) return <main className="grid min-h-screen place-items-center bg-background"><Link to="/" className="underline">Accedi per usare Pubblica PDF</Link></main>;
  return <Regia />;
}

function Regia() {
  const [sala] = useState(() => {
    const s = sessionStorage.getItem("safeboard-pdf-sala") ?? Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("safeboard-pdf-sala", s);
    return s;
  });
  const [scelto, setScelto] = useState<{ file: File; id: number } | null>(null);
  const [vista, setVista] = useState<Vista>({ x: 0, y: 0, w: 1 });
  const [rapporto, setRapporto] = useState(16 / 9);
  const [congela, setCongela] = useState(false);
  const [oscura, setOscura] = useState(false);
  const [tutta, setTutta] = useState(false);
  const [intera, setIntera] = useState(false);
  const [mostraQr, setMostraQr] = useState(false);
  const [punto, setPunto] = useState<Punto | null>(null);
  // Codice casuale: comanda solo chi inquadra il QR.
  const [codice] = useState(() => {
    const c = sessionStorage.getItem("safeboard-pdf-telecomando") ?? crypto.randomUUID();
    sessionStorage.setItem("safeboard-pdf-telecomando", c);
    return c;
  });
  const { doc, errore } = useDocumento(scelto?.file ?? null);
  const { nodo, ref, w, h } = useMisura();

  const { cime, altezza } = impagina(doc?.rapporti ?? []);
  // Pagina corrente: in «Pagina intera» è quella che inizia in vista.y.
  const libera = limita(vista, rapporto, altezza);
  const soglia = intera ? vista.y + 1e-6 : libera.y + (libera.w / rapporto) * 0.3;
  let pagina = 0;
  cime.forEach((c, i) => { if (c <= soglia) pagina = i; });

  // «Pagina intera»: tutta la pagina, centrata e più grande possibile.
  const r = doc?.rapporti[pagina] ?? 1;
  const largo = Math.max(1, r * rapporto);
  const v: Vista = intera && doc
    ? { w: largo, x: (1 - largo) / 2, y: (cime[pagina] ?? 0) - (largo / rapporto - r) / 2, sola: pagina }
    : libera;

  // Riquadro proiettato dentro l'area di regia.
  const margine = tutta ? 48 : 0;
  const fw = Math.max(0, Math.min(w - margine * 2, (h - margine * 2) * rapporto));
  const fh = fw / rapporto;
  const fx = (w - fw) / 2;
  const fy = (h - fh) / 2;
  const scala = fw / v.w;

  // Zoom, trascinamento e scorrimento escono da «Pagina intera».
  const muovi = useCallback((f: (v: Vista) => Vista) => {
    setIntera(false);
    setVista((p) => limita(f(limita(p, rapporto, altezza)), rapporto, altezza));
  }, [rapporto, altezza]);
  /** Zoom tenendo fermo il punto (px, py), in frazioni del riquadro. */
  const zoom = useCallback((k: number, px = 0.5, py = 0.5) => muovi((a) => {
    const nw = Math.min(2, Math.max(1 / 6, a.w * k));
    return { w: nw, x: a.x + (a.w - nw) * px, y: a.y + ((a.w - nw) / rapporto) * py };
  }), [muovi, rapporto]);

  const vai = useCallback((i: number) => {
    const c = cime[i];
    if (c === undefined) return;
    if (intera) setVista((p) => ({ ...p, y: c }));
    else muovi((a) => ({ ...a, y: c }));
  }, [cime, intera, muovi]);
  const paginaIntera = () => {
    setVista({ x: 0, w: 1, y: cime[pagina] ?? 0 });
    setIntera(!intera);
  };
  /** Barra spaziatrice: avanti; con Maiusc indietro. */
  const sfoglia = useRef<(tasto: string, maiusc: boolean) => void>(() => {});
  sfoglia.current = (tasto, maiusc) => {
    const indietro = tasto === "ArrowLeft" || tasto === "PageUp" || (tasto === " " && maiusc);
    vai(pagina + (indietro ? -1 : 1));
  };

  // Ciò che gli alunni stanno vedendo: con Congela resta fermo.
  const inviato = useRef<{ doc: { file: File; id: number } | null; vista: Vista }>({ doc: null, vista: v });
  const oscuraRef = useRef(oscura);
  oscuraRef.current = oscura;
  const rete = useRef<BroadcastChannel | null>(null);
  const puntoRef = useRef<Punto | null>(null);
  const invia = useCallback(() => {
    const { doc: d, vista: vi } = inviato.current;
    if (!d) return;
    rete.current?.postMessage({ tipo: "documento", ...d });
    rete.current?.postMessage({ tipo: "vista", vista: vi, oscura: oscuraRef.current });
    rete.current?.postMessage({ tipo: "punta", punto: puntoRef.current });
  }, []);

  useEffect(() => {
    const c = canale(sala);
    rete.current = c;
    c.onmessage = (e: MessageEvent<Messaggio>) => {
      if (e.data.tipo === "ciao") invia();
      if (e.data.tipo === "tasto") sfoglia.current(e.data.tasto, e.data.maiusc);
      if (e.data.tipo === "formato") setRapporto(e.data.rapporto);
    };
    const chiusa = () => c.postMessage({ tipo: "chiusa" });
    window.addEventListener("pagehide", chiusa);
    c.postMessage({ tipo: "chiusa" });
    // «chiusa» fa ripartire da zero un'eventuale finestra alunni già aperta, che risponde col suo formato.
    return () => { window.removeEventListener("pagehide", chiusa); chiusa(); c.close(); rete.current = null; };
  }, [sala, invia]);

  useEffect(() => {
    if (!congela && doc && scelto) inviato.current = { doc: scelto, vista: { ...v } };
    invia();
  }, [congela, oscura, doc, scelto, v.x, v.y, v.w, v.sola, invia]);

  useEffect(() => {
    if (!nodo || !doc) return;
    const rotella = (e: WheelEvent) => {
      e.preventDefault();
      const r = nodo.getBoundingClientRect();
      const passo = e.deltaMode === 1 ? 20 : 1;
      if (e.ctrlKey) zoom(Math.exp(e.deltaY * passo * 0.002), (e.clientX - r.left - fx) / fw, (e.clientY - r.top - fy) / fh);
      else muovi((a) => ({ ...a, x: a.x + (e.deltaX * passo) / scala, y: a.y + (e.deltaY * passo) / scala }));
    };
    const tasto = (e: KeyboardEvent) => {
      if (e.key === " " && !e.ctrlKey && !e.metaKey) {
        // Non deve «premere» il pulsante cliccato per ultimo (es. Oscura).
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
        if (!e.repeat) sfoglia.current(" ", e.shiftKey);
        return;
      }
      const azioni: Record<string, () => void> = {
        ArrowDown: () => muovi((a) => ({ ...a, y: a.y + a.w * 0.1 })),
        ArrowUp: () => muovi((a) => ({ ...a, y: a.y - a.w * 0.1 })),
        ArrowRight: () => vai(pagina + 1),
        ArrowLeft: () => vai(pagina - 1),
        PageDown: () => vai(pagina + 1),
        PageUp: () => vai(pagina - 1),
        "+": () => zoom(0.85),
        "-": () => zoom(1 / 0.85),
        "0": () => muovi((a) => ({ ...a, x: 0, w: 1 })),
      };
      const f = azioni[e.key];
      if (f && !e.ctrlKey && !e.metaKey) { e.preventDefault(); f(); }
    };
    nodo.addEventListener("wheel", rotella, { passive: false });
    window.addEventListener("keydown", tasto);
    return () => { nodo.removeEventListener("wheel", rotella); window.removeEventListener("keydown", tasto); };
  }, [nodo, doc, fx, fy, fw, fh, scala, pagina, muovi, zoom, vai]);

  // Appena il telefono si collega, il QR si chiude.
  useTelecomando(codice, (comando) => {
    if (comando === "ciao") setMostraQr(false);
    else sfoglia.current(comando === "avanti" ? "ArrowRight" : "ArrowLeft", false);
  }, setPunto, rapporto, {
    barre: doc ? calcolaBarre(v, rapporto, cime[pagina] ?? 0, doc.rapporti[pagina] ?? 0, intera) : SENZA_BARRE,
    congelato: congela,
    scorri: (s) => muovi((a) => applicaScorrimento(a, s, rapporto, cime[pagina] ?? 0, doc?.rapporti[pagina] ?? 0)),
  });
  useEffect(() => { puntoRef.current = punto; rete.current?.postMessage({ tipo: "punta", punto }); }, [punto]);

  const presa = useRef<{ x: number; y: number } | null>(null);
  const trascina = (e: PointerEvent) => {
    const da = presa.current;
    if (!da || !scala) return;
    presa.current = { x: e.clientX, y: e.clientY };
    muovi((a) => ({ ...a, x: a.x - (e.clientX - da.x) / scala, y: a.y - (e.clientY - da.y) / scala }));
  };

  const apri = () => {
    const f = apriSuSecondoSchermo(`/pubblica-pdf/alunni#${sala}`, `safeboard-pdf-${sala}`);
    if (!f) toast.error("Il browser ha bloccato la finestra: consenti i popup per questo sito.");
  };

  return (
    <main className="flex h-screen flex-col bg-background">
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <Button size="sm" variant="secondary" asChild>
          <label className="cursor-pointer focus-within:ring-2"><Upload className="h-4 w-4" /> Carica PDF
            <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) { setScelto({ file, id: Date.now() }); setVista({ x: 0, y: 0, w: 1 }); }
              e.target.value = "";
            }} />
          </label>
        </Button>
        <Button size="sm" onClick={apri}><MonitorUp className="h-4 w-4" /> Apri schermo alunni</Button>
        {doc && <>
          <Button size="sm" variant="outline" aria-label="Pagina precedente" onClick={() => vai(pagina - 1)}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-sm tabular-nums">Pagina {pagina + 1} di {doc.rapporti.length}</span>
          <Button size="sm" variant="outline" aria-label="Pagina successiva" onClick={() => vai(pagina + 1)}><ChevronRight className="h-4 w-4" /></Button>
          <Button size="sm" variant="outline" aria-label="Rimpicciolisci" onClick={() => zoom(1 / 0.85)}><ZoomOut className="h-4 w-4" /></Button>
          <span className="w-12 text-center text-sm tabular-nums">{Math.round(100 / v.w)}%</span>
          <Button size="sm" variant="outline" aria-label="Ingrandisci" onClick={() => zoom(0.85)}><ZoomIn className="h-4 w-4" /></Button>
          <Button size="sm" variant="outline" onClick={() => muovi((a) => ({ ...a, x: 0, w: 1 }))}><MoveHorizontal className="h-4 w-4" /> Adatta larghezza</Button>
          <Button size="sm" variant={intera ? "default" : "outline"} aria-pressed={intera} onClick={paginaIntera}><Maximize className="h-4 w-4" /> Pagina intera</Button>
        </>}
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" aria-pressed={mostraQr} onClick={() => setMostraQr(!mostraQr)}><Smartphone className="h-4 w-4" /> Telecomando</Button>
          <Button size="sm" variant="outline" aria-pressed={tutta} onClick={() => setTutta(!tutta)}>{tutta ? "Tutta la mia finestra" : "Come gli alunni"}</Button>
          <Button size="sm" variant={congela ? "default" : "outline"} aria-pressed={congela} onClick={() => setCongela(!congela)}><Snowflake className="h-4 w-4" /> {congela ? "Congelato" : "Congela"}</Button>
          <Button size="sm" variant={oscura ? "destructive" : "outline"} aria-pressed={oscura} onClick={() => setOscura(!oscura)}><EyeOff className="h-4 w-4" /> {oscura ? "Oscurato" : "Oscura"}</Button>
        </div>
      </div>
      <div ref={ref} className="relative flex-1 touch-none select-none overflow-hidden bg-neutral-800 active:cursor-grabbing"
        style={{ cursor: doc ? "grab" : undefined }}
        onPointerDown={(e) => { presa.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={trascina} onPointerUp={() => { presa.current = null; }} onPointerCancel={() => { presa.current = null; }}>
        {doc && (tutta
          ? <Pagine doc={doc} scala={scala} ox={fx - v.x * scala} oy={fy - v.y * scala} altoArea={h} sola={v.sola} />
          : <div className="absolute overflow-hidden" style={{ left: fx, top: fy, width: fw, height: fh }}>
              <Pagine doc={doc} scala={scala} ox={-v.x * scala} oy={-v.y * scala} altoArea={fh} sola={v.sola} />
            </div>)}
        {doc && tutta && <div className="pointer-events-none absolute border-2 border-dashed border-amber-400" style={{ left: fx, top: fy, width: fw, height: fh, boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.45)" }} />}
        {doc && punto && <Freccia left={fx + punto.x * fw} top={fy + punto.y * fh} />}
        {mostraQr && <PannelloQr codice={codice} />}
        {!doc && <p className="grid h-full place-items-center px-6 text-center text-white">{errore ? "Non riesco ad aprire questo file. Scegli un PDF valido e senza password." : scelto ? "Apro il PDF…" : "Carica un PDF per iniziare. Resta sul tuo computer."}</p>}
      </div>
    </main>
  );
}
