/**
 * File: telecomando.ts
 * Percorso: src/features/pubblica-pdf/telecomando.ts
 * Ultima modifica: 2026-12-22
 * Revisione: 02
 * Scopo: canale tra telefono e regia (Supabase Realtime)
 */
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Punto } from "./sync";

export type Comando = "avanti" | "indietro" | "ciao";

export const canaleTelecomando = (codice: string) => supabase.channel(`pdf-telecomando-${codice}`);

/** La regia ascolta il telefono: comandi e puntatore. */
export function useTelecomando(codice: string, esegui: (c: Comando) => void, punta: (p: Punto | null) => void, rapporto: number) {
  const azioni = useRef({ esegui, punta, rapporto });
  azioni.current = { esegui, punta, rapporto };
  useEffect(() => {
    const canale = canaleTelecomando(codice);
    let scadenza: ReturnType<typeof setTimeout> | undefined;
    canale
      .on("broadcast", { event: "comando" }, ({ payload }) => {
        azioni.current.esegui(payload.comando as Comando);
        void canale.send({ type: "broadcast", event: "ricevuto", payload: { rapporto: azioni.current.rapporto } });
      })
      .on("broadcast", { event: "punta" }, ({ payload }) => {
        clearTimeout(scadenza);
        const punto = payload.punto as Punto | null;
        azioni.current.punta(punto);
        // Se il telefono si scollega mentre premi, la freccia non resta ferma.
        if (punto) scadenza = setTimeout(() => azioni.current.punta(null), 3000);
      })
      .subscribe();
    return () => {
      clearTimeout(scadenza);
      azioni.current.punta(null);
      void supabase.removeChannel(canale);
    };
  }, [codice]);
}
