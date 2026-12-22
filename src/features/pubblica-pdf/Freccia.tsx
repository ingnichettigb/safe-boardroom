/**
 * File: Freccia.tsx
 * Percorso: src/features/pubblica-pdf/Freccia.tsx
 * Ultima modifica: 2026-12-22
 * Revisione: 01
 * Scopo: freccia puntatore che cambia colore in base allo sfondo
 */
import { useLayoutEffect, useRef, useState } from "react";

const COLORI = ["#ef1c1c", "#ffe600", "#0057ff"] as const;

/** Colori del PDF sotto la freccia (punta in left, top). */
function campioni(left: number, top: number) {
  const trovati: number[][] = [];
  for (const [dx, dy] of [[2, 4], [8, 18], [18, 30], [28, 28], [6, 34]] as const) {
    const x = left + dx;
    const y = top + dy;
    const tela = document.elementsFromPoint(x, y).find((n) => n instanceof HTMLCanvasElement);
    if (!(tela instanceof HTMLCanvasElement) || !tela.width) continue;
    const r = tela.getBoundingClientRect();
    const p = tela.getContext("2d")?.getImageData(((x - r.left) / r.width) * tela.width, ((y - r.top) / r.height) * tela.height, 1, 1).data;
    if (p && p[3]) trovati.push([p[0]!, p[1]!, p[2]!]);
  }
  return trovati;
}

/** Il rosso, salvo che si confonda con lo sfondo. */
function scegli(sfondo: number[][]) {
  const distanza = (colore: string) => {
    const c = [1, 3, 5].map((i) => parseInt(colore.slice(i, i + 2), 16));
    return Math.min(999, ...sfondo.map((s) => Math.hypot(s[0]! - c[0]!, s[1]! - c[1]!, s[2]! - c[2]!)));
  };
  return COLORI.find((c) => distanza(c) > 140) ?? [...COLORI].sort((a, b) => distanza(b) - distanza(a))[0]!;
}

export function Freccia({ left, top }: { left: number; top: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [colore, setColore] = useState<string>(COLORI[0]);
  useLayoutEffect(() => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setColore(scegli(campioni(r.left, r.top)));
  }, [left, top]);
  return (
    <svg ref={ref} aria-hidden width="44" height="52" viewBox="-2 -2 26 31" className="pointer-events-none absolute z-20 drop-shadow-lg" style={{ left, top }}>
      <path d="M0 0 L0 22 L6 17 L10 26 L15 24 L11 15 L19 15 Z" fill={colore} stroke={colore === COLORI[1] ? "#000" : "#fff"} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
