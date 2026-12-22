/**
 * File: SchermoAlunni.tsx
 * Percorso: src/features/pubblica-pdf/SchermoAlunni.tsx
 * Ultima modifica: 2026-12-22
 * Revisione: 03
 * Scopo: finestra per lo schermo esteso: mostra solo ciò che invia la regia
 */
import { useEffect, useState } from "react";
import { Freccia } from "./Freccia";
import { Pagine, useDocumento, useMisura } from "./Pagine";
import { canale, type Messaggio, type Punto, type Vista } from "./sync";

export function SchermoAlunni() {
  const [file, setFile] = useState<Blob | null>(null);
  const [stato, setStato] = useState<{ vista: Vista; oscura: boolean } | null>(null);
  const [intero, setIntero] = useState(false);
  const [punto, setPunto] = useState<Punto | null>(null);
  const { nodo, ref, w, h } = useMisura();
  const { doc } = useDocumento(file);

  useEffect(() => {
    if (!nodo) return;
    const c = canale(window.location.hash.slice(1));
    let ultimo = 0;
    const formato = () => { if (nodo.clientHeight) c.postMessage({ tipo: "formato", rapporto: nodo.clientWidth / nodo.clientHeight }); };
    c.onmessage = (e: MessageEvent<Messaggio>) => {
      const m = e.data;
      if (m.tipo === "documento" && m.id !== ultimo) { ultimo = m.id; setStato(null); setFile(m.file); }
      if (m.tipo === "vista") setStato(m);
      if (m.tipo === "punta") setPunto(m.punto);
      if (m.tipo === "chiusa") { ultimo = 0; setStato(null); setFile(null); setPunto(null); formato(); }
    };
    // Se il fuoco è su questa finestra, i tasti di scorrimento vengono girati alla regia.
    const tasto = (e: KeyboardEvent) => {
      if (![" ", "ArrowLeft", "ArrowRight", "PageUp", "PageDown"].includes(e.key) || e.repeat || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      c.postMessage({ tipo: "tasto", tasto: e.key, maiusc: e.shiftKey });
    };
    window.addEventListener("keydown", tasto);
    c.postMessage({ tipo: "ciao" });
    formato();
    const oss = new ResizeObserver(formato);
    oss.observe(nodo);
    const cambio = () => setIntero(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", cambio);
    return () => { oss.disconnect(); window.removeEventListener("keydown", tasto); document.removeEventListener("fullscreenchange", cambio); c.close(); };
  }, [nodo]);

  // Il riquadro mantiene il formato della regia anche se questa finestra cambia misura (Congela).
  const scala = stato ? w / stato.vista.w : 0;
  return (
    <main ref={ref} onClick={() => { void document.documentElement.requestFullscreen?.(); }} className="fixed inset-0 overflow-hidden bg-neutral-900">
      {doc && stato && !stato.oscura && <Pagine doc={doc} scala={scala} ox={-stato.vista.x * scala} oy={-stato.vista.y * scala} altoArea={h} sola={stato.vista.sola} />}
      {doc && stato && !stato.oscura && punto && <Freccia left={punto.x * w} top={punto.y * h} />}
      {!intero && <p className="absolute bottom-3 right-3 rounded bg-black/70 px-3 py-1 text-sm text-white">Clicca per lo schermo intero</p>}
    </main>
  );
}
