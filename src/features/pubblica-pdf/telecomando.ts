/**
 * File: telecomando.ts
 * Percorso: src/features/pubblica-pdf/telecomando.ts
 * Ultima modifica: 2026-12-22
 * Revisione: 01
 * Scopo: canale tra telefono e regia (Supabase Realtime)
 */
import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Comando = "avanti" | "indietro" | "ciao";

export const canaleTelecomando = (codice: string) => supabase.channel(`pdf-telecomando-${codice}`);

/** La regia ascolta il telefono e risponde «ricevuto». */
export function useTelecomando(codice: string, esegui: (c: Comando) => void) {
  const azione = useRef(esegui);
  azione.current = esegui;
  useEffect(() => {
    const canale = canaleTelecomando(codice);
    canale
      .on("broadcast", { event: "comando" }, ({ payload }) => {
        azione.current(payload.comando as Comando);
        void canale.send({ type: "broadcast", event: "ricevuto", payload: {} });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(canale);
    };
  }, [codice]);
}
