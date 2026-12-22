/**
 * File: TelecomandoPdf.tsx
 * Percorso: src/features/pubblica-pdf/TelecomandoPdf.tsx
 * Ultima modifica: 2026-12-22
 * Revisione: 02
 * Scopo: telefono: touchpad per la freccia e tasti pagina su/giù
 */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import type { Punto } from "./sync";
import { canaleTelecomando, type Comando } from "./telecomando";

const TASTO = "flex flex-1 items-center justify-center rounded-3xl bg-gradient-to-b text-white shadow-[inset_0_-6px_10px_rgb(0_0_0/0.25),inset_0_4px_8px_rgb(255_255_255/0.4)] active:scale-95";

export function TelecomandoPdf() {
  const [stato, setStato] = useState("Collegamento…");
  const [rapporto, setRapporto] = useState(16 / 9);
  const [premuto, setPremuto] = useState<Punto | null>(null);
  const invia = useRef<(c: Comando) => void>(() => {});
  const punta = useRef<(p: Punto | null) => void>(() => {});
  const punto = useRef<Punto | null>(null);
  const ultimo = useRef(0);

  useEffect(() => {
    const canale = canaleTelecomando(window.location.hash.slice(1));
    let attesa: ReturnType<typeof setTimeout> | undefined;
    invia.current = (comando) => {
      clearTimeout(attesa);
      attesa = setTimeout(() => setStato("La regia non risponde"), 3000);
      void canale.send({ type: "broadcast", event: "comando", payload: { comando } });
    };
    punta.current = (p) => void canale.send({ type: "broadcast", event: "punta", payload: { punto: p } });
    // Finché il dito resta fermo, ricorda alla regia che la freccia è ancora premuta.
    const battito = setInterval(() => { if (punto.current) punta.current(punto.current); }, 1000);
    canale
      .on("broadcast", { event: "ricevuto" }, ({ payload }) => {
        clearTimeout(attesa);
        setStato("Collegato alla regia");
        if (payload.rapporto) setRapporto(payload.rapporto as number);
      })
      .subscribe((s) => {
        if (s === "SUBSCRIBED") invia.current("ciao");
        else setStato("Collegamento perso, attendi…");
      });
    return () => {
      clearTimeout(attesa);
      clearInterval(battito);
      void canale.unsubscribe();
    };
  }, []);

  const muovi = (e: PointerEvent<HTMLDivElement>, subito = false) => {
    const r = e.currentTarget.getBoundingClientRect();
    const tra01 = (n: number) => Math.min(1, Math.max(0, n));
    punto.current = { x: tra01((e.clientX - r.left) / r.width), y: tra01((e.clientY - r.top) / r.height) };
    setPremuto(punto.current);
    // Al massimo circa 16 invii al secondo.
    if (subito || e.timeStamp - ultimo.current > 60) {
      ultimo.current = e.timeStamp;
      punta.current(punto.current);
    }
  };
  const lascia = () => {
    punto.current = null;
    setPremuto(null);
    punta.current(null);
  };

  return (
    <main className="fixed inset-0 flex select-none flex-col gap-3 bg-background p-3">
      <p className="text-center text-sm" role="status">{stato}</p>
      <div
        className="relative w-full shrink-0 touch-none overflow-hidden rounded-2xl border-2 bg-muted"
        style={{ aspectRatio: rapporto, maxHeight: "45%" }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); muovi(e, true); }}
        onPointerMove={(e) => { if (punto.current) muovi(e); }}
        onPointerUp={lascia}
        onPointerCancel={lascia}
      >
        {premuto ? (
          <span className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600" style={{ left: `${premuto.x * 100}%`, top: `${premuto.y * 100}%` }} />
        ) : (
          <span className="grid h-full place-items-center text-sm text-muted-foreground">Premi e scorri per indicare</span>
        )}
      </div>
      <button type="button" aria-label="Pagina successiva" className={`${TASTO} from-sky-400 to-blue-600`} onClick={() => invia.current("avanti")}>
        <ArrowBigUp className="h-24 w-24 fill-current" />
      </button>
      <button type="button" aria-label="Pagina precedente" className={`${TASTO} from-emerald-400 to-green-700`} onClick={() => invia.current("indietro")}>
        <ArrowBigDown className="h-24 w-24 fill-current" />
      </button>
    </main>
  );
}
