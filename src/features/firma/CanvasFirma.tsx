/* ==========================================================================
 * Titolo:         CanvasFirma.tsx
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/features/firma/CanvasFirma.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Riquadro per firmare con il dito o il mouse; restituisce un PNG trasparente.
 * ========================================================================== */

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { MAX_CARATTERI_FIRMA } from "./stato";

const LARGHEZZA = 900;
const ALTEZZA = 360;

/** Toglie i margini vuoti, così la firma riempie bene lo spazio sui documenti. */
function esporta(tela: HTMLCanvasElement, area: Area): string {
  const m = 12;
  const x = Math.max(0, area.x0 - m);
  const y = Math.max(0, area.y0 - m);
  const w = Math.min(LARGHEZZA, area.x1 + m) - x;
  const h = Math.min(ALTEZZA, area.y1 + m) - y;
  let dato = "";
  for (const scala of [1, 0.75, 0.5]) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * scala));
    c.height = Math.max(1, Math.round(h * scala));
    c.getContext("2d")!.drawImage(tela, x, y, w, h, 0, 0, c.width, c.height);
    dato = c.toDataURL("image/png");
    if (dato.length <= MAX_CARATTERI_FIRMA) break;
  }
  return dato;
}

type Area = { x0: number; y0: number; x1: number; y1: number };

export function CanvasFirma({ onCambia }: { onCambia: (firma: string | null) => void }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const area = useRef<Area | null>(null);
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const [vuota, setVuota] = useState(true);

  useEffect(() => {
    const ctx = tela.current?.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#000";
  }, []);

  const punto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * LARGHEZZA) / r.width,
      y: ((e.clientY - r.top) * ALTEZZA) / r.height,
    };
  };
  const traccia = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const ctx = tela.current?.getContext("2d");
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    const z = area.current ?? { x0: a.x, y0: a.y, x1: a.x, y1: a.y };
    area.current = {
      x0: Math.min(z.x0, a.x, b.x),
      y0: Math.min(z.y0, a.y, b.y),
      x1: Math.max(z.x1, a.x, b.x),
      y1: Math.max(z.y1, a.y, b.y),
    };
  };
  const fine = () => {
    if (!ultimo.current) return;
    ultimo.current = null;
    const z = area.current;
    // Un solo puntino non è una firma.
    if (!z || Math.max(z.x1 - z.x0, z.y1 - z.y0) < 40 || !tela.current) return;
    setVuota(false);
    onCambia(esporta(tela.current, z));
  };

  return (
    <div className="space-y-2">
      <canvas
        ref={tela}
        width={LARGHEZZA}
        height={ALTEZZA}
        aria-label="Riquadro per la firma"
        className="w-full touch-none rounded-md border-2 border-dashed border-neutral-500 bg-white"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          ultimo.current = punto(e);
        }}
        onPointerMove={(e) => {
          if (!ultimo.current) return;
          const p = punto(e);
          traccia(ultimo.current, p);
          ultimo.current = p;
        }}
        onPointerUp={fine}
        onPointerCancel={fine}
      />
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => {
          tela.current?.getContext("2d")?.clearRect(0, 0, LARGHEZZA, ALTEZZA);
          area.current = null;
          setVuota(true);
          onCambia(null);
        }}
      >
        Cancella
      </Button>
      {vuota && <p className="text-center text-sm text-muted-foreground">Firma nel riquadro.</p>}
    </div>
  );
}
