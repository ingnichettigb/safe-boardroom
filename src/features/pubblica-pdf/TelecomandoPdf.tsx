/**
 * File: TelecomandoPdf.tsx
 * Percorso: src/features/pubblica-pdf/TelecomandoPdf.tsx
 * Ultima modifica: 2026-12-22
 * Revisione: 01
 * Scopo: pagina sul telefono con i tasti Avanti e Indietro
 */
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canaleTelecomando, type Comando } from "./telecomando";

export function TelecomandoPdf() {
  const [stato, setStato] = useState("Collegamento…");
  const invia = useRef<(c: Comando) => void>(() => {});

  useEffect(() => {
    const canale = canaleTelecomando(window.location.hash.slice(1));
    let attesa: ReturnType<typeof setTimeout> | undefined;
    invia.current = (comando) => {
      clearTimeout(attesa);
      attesa = setTimeout(() => setStato("La regia non risponde"), 3000);
      void canale.send({ type: "broadcast", event: "comando", payload: { comando } });
    };
    canale
      .on("broadcast", { event: "ricevuto" }, () => {
        clearTimeout(attesa);
        setStato("Collegato alla regia");
      })
      .subscribe((s) => {
        if (s === "SUBSCRIBED") invia.current("ciao");
        else setStato("Collegamento perso, attendi…");
      });
    return () => {
      clearTimeout(attesa);
      void canale.unsubscribe();
    };
  }, []);

  return (
    <main className="fixed inset-0 flex touch-manipulation select-none flex-col gap-3 bg-background p-3">
      <p className="text-center text-sm" role="status">{stato}</p>
      <Button className="h-auto flex-[2] text-2xl" onClick={() => invia.current("avanti")}>
        Avanti <ChevronRight className="h-8 w-8" />
      </Button>
      <Button variant="secondary" className="h-auto flex-1 text-2xl" onClick={() => invia.current("indietro")}>
        <ChevronLeft className="h-8 w-8" /> Indietro
      </Button>
    </main>
  );
}
