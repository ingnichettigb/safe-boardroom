/**
 * File: Pagine.tsx
 * Percorso: src/features/pubblica-pdf/Pagine.tsx
 * Ultima modifica: 2026-12-22
 * Revisione: 02
 * Scopo: lettura del PDF (PDF.js) e disegno delle pagine visibili
 */
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { impagina } from "./sync";

export type Documento = { pdf: PDFDocumentProxy; rapporti: number[] };

export function useDocumento(file: Blob | null) {
  const [doc, setDoc] = useState<Documento | null>(null);
  const [errore, setErrore] = useState(false);
  useEffect(() => {
    setDoc(null);
    setErrore(false);
    if (!file) return;
    let annullato = false;
    let chiudi: (() => void) | undefined;
    (async () => {
      // Import dinamico: PDF.js funziona solo nel browser.
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const lavoro = pdfjs.getDocument({
        data: await file.arrayBuffer(),
        standardFontDataUrl: "/pubblica-pdf/standard_fonts/",
        wasmUrl: "/pubblica-pdf/wasm/",
      });
      chiudi = () => void lavoro.destroy();
      if (annullato) return chiudi();
      const pdf = await lavoro.promise;
      const rapporti: number[] = [];
      for (let n = 1; n <= pdf.numPages; n++) {
        const vp = (await pdf.getPage(n)).getViewport({ scale: 1 });
        rapporti.push(vp.height / vp.width);
      }
      if (!annullato) setDoc({ pdf, rapporti });
    })().catch(() => { if (!annullato) setErrore(true); });
    return () => { annullato = true; chiudi?.(); };
  }, [file]);
  return { doc, errore };
}

function Pagina({ pdf, n, larghezza }: { pdf: PDFDocumentProxy; n: number; larghezza: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let annullato = false;
    let compito: { cancel: () => void } | undefined;
    // Breve attesa: durante lo zoom l'immagine si allarga, poi torna nitida.
    const attesa = setTimeout(async () => {
      const pagina = await pdf.getPage(n);
      if (annullato) return;
      const base = pagina.getViewport({ scale: 1 });
      const area = larghezza * larghezza * (base.height / base.width);
      const densita = Math.min(window.devicePixelRatio || 1, Math.sqrt(16e6 / area));
      const viewport = pagina.getViewport({ scale: (larghezza * densita) / base.width });
      const bozza = document.createElement("canvas");
      bozza.width = Math.floor(viewport.width);
      bozza.height = Math.floor(viewport.height);
      const lavoro = pagina.render({ canvas: bozza, viewport });
      compito = lavoro;
      await lavoro.promise.catch(() => { annullato = true; });
      const tela = ref.current;
      if (annullato || !tela) return;
      tela.width = bozza.width;
      tela.height = bozza.height;
      tela.getContext("2d")?.drawImage(bozza, 0, 0);
    }, 120);
    return () => { annullato = true; clearTimeout(attesa); compito?.cancel(); };
  }, [pdf, n, larghezza]);
  return <canvas ref={ref} className="block h-full w-full" />;
}

/** `scala` = pixel per larghezza pagina; `ox`, `oy` = punto dello schermo dove cade l'origine del documento. */
export function Pagine({ doc, scala, ox, oy, altoArea, sola }: { sola?: number | undefined; doc: Documento; scala: number; ox: number; oy: number; altoArea: number }) {
  const { cime } = impagina(doc.rapporti);
  return (
    <>
      {doc.rapporti.map((r, i) => {
        const top = oy + (cime[i] ?? 0) * scala;
        if (sola !== undefined && i !== sola) return null;
        if (top > altoArea + 200 || top + r * scala < -200) return null;
        return (
          <div key={i} className="absolute bg-white" style={{ left: ox, top, width: scala, height: r * scala }}>
            <Pagina pdf={doc.pdf} n={i + 1} larghezza={Math.round(scala)} />
          </div>
        );
      })}
    </>
  );
}

export function useMisura() {
  const [nodo, ref] = useState<HTMLElement | null>(null);
  const [misura, setMisura] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!nodo) return;
    const oss = new ResizeObserver(() => setMisura({ w: nodo.clientWidth, h: nodo.clientHeight }));
    oss.observe(nodo);
    return () => oss.disconnect();
  }, [nodo]);
  return { nodo, ref, ...misura };
}
