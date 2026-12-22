/**
 * File: sync.ts
 * Percorso: src/features/pubblica-pdf/sync.ts
 * Ultima modifica: 2026-12-22
 * Revisione: 03
 * Scopo: messaggi e geometria condivisi tra regia e schermo alunni
 */
/** Riquadro proiettato, in unità «larghezza pagina»: angolo in alto a sinistra e larghezza. */
/** `sola` = indice dell'unica pagina da mostrare (modalità «Pagina intera»). */
export type Vista = { x: number; y: number; w: number; sola?: number };

/** Posizione del puntatore, in frazioni del riquadro proiettato. */
export type Punto = { x: number; y: number };

export type Messaggio =
  | { tipo: "documento"; file: Blob; id: number }
  | { tipo: "vista"; vista: Vista; oscura: boolean }
  | { tipo: "chiusa" }
  | { tipo: "ciao" }
  | { tipo: "tasto"; tasto: string; maiusc: boolean }
  | { tipo: "punta"; punto: Punto | null }
  | { tipo: "formato"; rapporto: number };

export const canale = (sala: string) => new BroadcastChannel(`safeboard-pdf-${sala}`);
export const SPAZIO = 0.02;

/** Posizione verticale di ogni pagina; `rapporti` = altezza / larghezza. */
export function impagina(rapporti: number[]) {
  let y = 0;
  const cime = rapporti.map((r) => { const c = y; y += r + SPAZIO; return c; });
  return { cime, altezza: Math.max(0, y - SPAZIO) };
}

export function limita(v: Vista, rapportoSchermo: number, altezza: number): Vista {
  const w = Math.min(2, Math.max(1 / 6, v.w));
  const x = w >= 1 ? (1 - w) / 2 : Math.min(1 - w, Math.max(0, v.x));
  const y = Math.min(Math.max(0, altezza - w / rapportoSchermo), Math.max(0, v.y));
  return { x, y, w };
}
