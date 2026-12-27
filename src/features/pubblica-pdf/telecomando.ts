/**
 * File: telecomando.ts
 * Percorso: src/features/pubblica-pdf/telecomando.ts
 * Ultima modifica: 2026-12-27
 * Revisione: 04
 * Scopo: canale tra telefono e regia (Supabase Realtime) e calcolo delle barre di scorrimento
 */
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Punto, Vista } from "./sync";

export type Comando = "avanti" | "indietro" | "ciao";

export const canaleTelecomando = (codice: string) => supabase.channel(`pdf-telecomando-${codice}`);

/** Barre sul telefono: se servono e dove sono (0..1) dentro la pagina corrente. */
export type BarreVista = { yAttiva: boolean; y: number; xAttiva: boolean; x: number };
export type Scorrimento = { x?: number; y?: number };
export const SENZA_BARRE: BarreVista = { yAttiva: false, y: 0, xAttiva: false, x: 0 };

const tra01 = (n: number) => Math.min(1, Math.max(0, n));

export function calcolaBarre(v: Vista, rapportoSchermo: number, cimaPag: number, altezzaPag: number, intera: boolean): BarreVista {
  const maxY = Math.max(0, altezzaPag - v.w / rapportoSchermo);
  const maxX = Math.max(0, 1 - v.w);
  const yAttiva = !intera && maxY > 0.005;
  const xAttiva = !intera && maxX > 0.005;
  return { yAttiva, y: yAttiva ? tra01((v.y - cimaPag) / maxY) : 0, xAttiva, x: xAttiva ? tra01(v.x / maxX) : 0 };
}

/** Sposta la vista senza uscire dalla pagina corrente. */
export function applicaScorrimento(v: Vista, s: Scorrimento, rapportoSchermo: number, cimaPag: number, altezzaPag: number): Vista {
  return {
    ...v,
    ...(s.x === undefined ? {} : { x: tra01(s.x) * Math.max(0, 1 - v.w) }),
    ...(s.y === undefined ? {} : { y: cimaPag + tra01(s.y) * Math.max(0, altezzaPag - v.w / rapportoSchermo) }),
  };
}

type Scorrevole = { scorri: (s: Scorrimento) => void; barre: BarreVista; congelato: boolean };

/** La regia ascolta il telefono (comandi, puntatore, barre) e gli dice lo stato delle barre. */
export function useTelecomando(codice: string, esegui: (c: Comando) => void, punta: (p: Punto | null) => void, rapporto: number, vista?: Scorrevole) {
  const azioni = useRef({ esegui, punta, rapporto, vista });
  azioni.current = { esegui, punta, rapporto, vista };
  const aperto = useRef<ReturnType<typeof canaleTelecomando> | null>(null);
  const ultimoInvio = useRef(0);
  useEffect(() => {
    const canale = canaleTelecomando(codice);
    aperto.current = canale;
    canale
      .on("broadcast", { event: "comando" }, ({ payload }) => {
        azioni.current.esegui(payload.comando as Comando);
        const { rapporto: r, vista: s } = azioni.current;
        void canale.send({ type: "broadcast", event: "ricevuto", payload: { rapporto: r, barre: s?.barre, congelato: s?.congelato } });
      })
      .on("broadcast", { event: "punta" }, ({ payload }) => {
        azioni.current.punta(payload.punto as Punto | null);
      })
      .on("broadcast", { event: "scorri" }, ({ payload }) => {
        azioni.current.vista?.scorri(payload.scorrimento as Scorrimento);
      })
      .subscribe();
    return () => {
      aperto.current = null;
      azioni.current.punta(null);
      void supabase.removeChannel(canale);
    };
  }, [codice]);

  // Al massimo un invio ogni 100 ms; l'ultimo valore parte sempre.
  const { yAttiva, y, xAttiva, x } = vista?.barre ?? SENZA_BARRE;
  const congelato = vista?.congelato ?? false;
  useEffect(() => {
    const attesa = setTimeout(
      () => {
        ultimoInvio.current = Date.now();
        void aperto.current?.send({ type: "broadcast", event: "barre", payload: { barre: { yAttiva, y, xAttiva, x }, congelato } });
      },
      Math.max(0, 100 - (Date.now() - ultimoInvio.current)),
    );
    return () => clearTimeout(attesa);
  }, [yAttiva, y, xAttiva, x, congelato]);
}
