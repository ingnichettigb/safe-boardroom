/**
 * File: TelecomandoPdf.tsx
 * Percorso: src/features/pubblica-pdf/TelecomandoPdf.tsx
 * Ultima modifica: 2026-12-27
 * Revisione: 04
 * Scopo: telefono: touchpad per la freccia, tasti pagina su/giù e barre di scorrimento automatiche
 */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import type { Punto } from "./sync";
import { canaleTelecomando, SENZA_BARRE, type BarreVista, type Comando, type Scorrimento } from "./telecomando";

const TASTO = "flex flex-1 items-center justify-center rounded-3xl bg-gradient-to-b text-white shadow-[inset_0_-6px_10px_rgb(0_0_0/0.25),inset_0_4px_8px_rgb(255_255_255/0.4)] active:scale-95";

type Asse = "x" | "y";

/** Barra da toccare o trascinare; il cursore è grande quanto un pollice. */
function Barra({ asse, valore, inizia, muovi, lascia }: { asse: Asse; valore: number; inizia: () => void; muovi: (v: number, t: number) => void; lascia: (v: number) => void }) {
  const verticale = asse === "y";
  const premuto = useRef(false);
  const ultimo = useRef(valore);
  const leggi = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const cursore = 90;
    const corsa = (verticale ? r.height : r.width) - cursore;
    const da = (verticale ? e.clientY - r.top : e.clientX - r.left) - cursore / 2;
    ultimo.current = corsa > 0 ? Math.min(1, Math.max(0, da / corsa)) : 0;
    return ultimo.current;
  };
  const fine = () => {
    if (!premuto.current) return;
    premuto.current = false;
    lascia(ultimo.current);
  };
  return (
    <div
      role="slider"
      aria-label={verticale ? "Scorri pagina in verticale" : "Scorri pagina in orizzontale"}
      aria-orientation={verticale ? "vertical" : "horizontal"}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(valore * 100)}
      tabIndex={0}
      className={`relative shrink-0 touch-none rounded-2xl border-2 bg-muted ${verticale ? "w-[90px]" : "h-[90px] w-full"}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        premuto.current = true;
        inizia();
        muovi(leggi(e), e.timeStamp);
      }}
      onPointerMove={(e) => {
        if (premuto.current) muovi(leggi(e), e.timeStamp);
      }}
      onPointerUp={fine}
      onPointerCancel={fine}
    >
      <span
        className={`pointer-events-none absolute rounded-xl bg-primary ${verticale ? "inset-x-1 h-[90px]" : "inset-y-1 w-[90px]"}`}
        style={{ [verticale ? "top" : "left"]: `calc(${valore * 100}% - ${valore * 90}px)` }}
      />
    </div>
  );
}

export function TelecomandoPdf() {
  const [stato, setStato] = useState("Collegamento…");
  const [rapporto, setRapporto] = useState(16 / 9);
  const [posizione, setPosizione] = useState<Punto | null>(null);
  const invia = useRef<(c: Comando) => void>(() => {});
  const punta = useRef<(p: Punto | null) => void>(() => {});
  const punto = useRef<Punto | null>(null);
  const ultimo = useRef(0);
  const [barre, setBarre] = useState<BarreVista>(SENZA_BARRE);
  const [congelato, setCongelato] = useState(false);
  const scorri = useRef<(s: Scorrimento) => void>(() => {});
  const trascinando = useRef<Asse | null>(null);
  const ricevute = useRef<BarreVista>(SENZA_BARRE);
  const rilascio = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ultimoScorri = useRef(0);

  /** Mentre si trascina (e poco dopo) il cursore sotto il dito non segue la regia. */
  const aggiorna = (b: BarreVista | undefined) => {
    if (!b) return;
    ricevute.current = b;
    const asse = trascinando.current;
    if (asse && !(asse === "x" ? b.xAttiva : b.yAttiva)) trascinando.current = null;
    setBarre((prima) => (trascinando.current ? { ...b, [trascinando.current]: prima[trascinando.current] } : b));
  };
  const libera = () => {
    clearTimeout(rilascio.current);
    trascinando.current = null;
  };

  useEffect(() => {
    const canale = canaleTelecomando(window.location.hash.slice(1));
    let attesa: ReturnType<typeof setTimeout> | undefined;
    invia.current = (comando) => {
      clearTimeout(attesa);
      attesa = setTimeout(() => setStato("La regia non risponde"), 3000);
      void canale.send({ type: "broadcast", event: "comando", payload: { comando } });
    };
    punta.current = (p) => void canale.send({ type: "broadcast", event: "punta", payload: { punto: p } });
    scorri.current = (s) => void canale.send({ type: "broadcast", event: "scorri", payload: { scorrimento: s } });
    canale
      .on("broadcast", { event: "ricevuto" }, ({ payload }) => {
        clearTimeout(attesa);
        setStato("Collegato alla regia");
        if (payload.rapporto) setRapporto(payload.rapporto as number);
        aggiorna(payload.barre as BarreVista | undefined);
        setCongelato(!!payload.congelato);
      })
      .on("broadcast", { event: "barre" }, ({ payload }) => {
        aggiorna(payload.barre as BarreVista);
        setCongelato(!!payload.congelato);
      })
      .subscribe((s) => {
        if (s === "SUBSCRIBED") invia.current("ciao");
        else setStato("Collegamento perso, attendi…");
      });
    return () => {
      clearTimeout(attesa);
      clearTimeout(rilascio.current);
      void canale.unsubscribe();
    };
  }, []);

  const dito = useRef<{ x: number; y: number } | null>(null);
  const sposta = (p: Punto | null) => {
    punto.current = p;
    setPosizione(p);
  };
  // Come un touchpad: il dito sposta la freccia da dove si trova.
  const muovi = (e: PointerEvent<HTMLDivElement>) => {
    const da = dito.current;
    const attuale = punto.current;
    if (!da || !attuale) return;
    const r = e.currentTarget.getBoundingClientRect();
    const tra01 = (n: number) => Math.min(1, Math.max(0, n));
    sposta({ x: tra01(attuale.x + ((e.clientX - da.x) / r.width) * 1.2), y: tra01(attuale.y + ((e.clientY - da.y) / r.height) * 1.2) });
    dito.current = { x: e.clientX, y: e.clientY };
    // Al massimo circa 16 invii al secondo.
    if (e.timeStamp - ultimo.current > 60) {
      ultimo.current = e.timeStamp;
      punta.current(punto.current);
    }
  };
  const premi = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dito.current = { x: e.clientX, y: e.clientY };
    if (!punto.current) sposta({ x: 0.5, y: 0.5 });
    punta.current(punto.current);
  };
  /** La freccia resta dov'è: si invia solo l'ultima posizione. */
  const lascia = () => {
    dito.current = null;
    punta.current(punto.current);
  };
  const nascondi = () => {
    sposta(null);
    punta.current(null);
  };

  const barra = (asse: Asse) => (
    <Barra
      asse={asse}
      valore={barre[asse]}
      inizia={() => {
        libera();
        trascinando.current = asse;
        ultimoScorri.current = 0;
      }}
      muovi={(v, t) => {
        setBarre((b) => ({ ...b, [asse]: v }));
        // Al massimo circa 16 invii al secondo, come la freccia.
        if (t - ultimoScorri.current > 60) {
          ultimoScorri.current = t;
          scorri.current({ [asse]: v });
        }
      }}
      lascia={(v) => {
        scorri.current({ [asse]: v });
        rilascio.current = setTimeout(() => {
          trascinando.current = null;
          setBarre(ricevute.current);
        }, 500);
      }}
    />
  );
  /** Cambiando pagina la posizione torna subito quella della regia. */
  const pagina = (c: Comando) => {
    libera();
    invia.current(c);
  };

  return (
    <main className="fixed inset-0 flex select-none flex-col gap-3 bg-background p-3">
      <p className="text-center text-sm" role="status">{stato}</p>
      {congelato && <p className="text-center text-sm font-semibold text-destructive">Schermo congelato</p>}
      <div
        className="relative w-full shrink-0 touch-none overflow-hidden rounded-2xl border-2 bg-muted"
        style={{ aspectRatio: rapporto, maxHeight: "45%" }}
        onPointerDown={premi}
        onPointerMove={muovi}
        onPointerUp={lascia}
        onPointerCancel={lascia}
      >
        {posizione ? (
          <span className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600" style={{ left: `${posizione.x * 100}%`, top: `${posizione.y * 100}%` }} />
        ) : (
          <span className="grid h-full place-items-center text-sm text-muted-foreground">Scorri per spostare la freccia</span>
        )}
      </div>
      <button type="button" className="rounded-xl border py-2 text-sm disabled:opacity-40" disabled={!posizione} onClick={nascondi}>
        Nascondi freccia
      </button>
      <div className="flex min-h-0 flex-1 gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <button type="button" aria-label="Pagina successiva" className={`${TASTO} from-sky-400 to-blue-600`} onClick={() => pagina("avanti")}>
            <ArrowBigUp className="h-24 w-24 fill-current" />
          </button>
          <button type="button" aria-label="Pagina precedente" className={`${TASTO} from-emerald-400 to-green-700`} onClick={() => pagina("indietro")}>
            <ArrowBigDown className="h-24 w-24 fill-current" />
          </button>
        </div>
        {barre.yAttiva && barra("y")}
      </div>
      {barre.xAttiva && barra("x")}
    </main>
  );
}
