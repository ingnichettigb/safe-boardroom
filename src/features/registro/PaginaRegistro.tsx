/**
 * File:        PaginaRegistro.tsx
 * Percorso:    src/features/registro/PaginaRegistro.tsx
 * Ultima mod.: 23/12/2026
 * Scopo:       Due pagine A4 verticali del registro del giorno: elenco alunni (max 35, ordine alfabetico per cognome) e 4 ore di lezione con anteprima degli argomenti al passaggio del mouse.
 */
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Campo, Spunta, Testo } from "./campi";
import {
  BLOCCHI_PER_FOGLIO,
  CORSI,
  LEZIONI,
  MAX_ALUNNI,
  nFogli,
  type Blocco,
  type DatiRegistro,
  type Lezione,
  type Riga,
} from "./corsi";

type Props = {
  dati: DatiRegistro;
  parte: number;
  set: (p: Partial<DatiRegistro>) => void;
  setRiga: (i: number, p: Partial<Riga>) => void;
  setBlocco: (i: number, p: Partial<Blocco>) => void;
};
type PropsElenco = Pick<Props, "dati" | "parte" | "set" | "setRiga">;
type PropsOre = Pick<Props, "dati" | "parte" | "set" | "setBlocco">;

const COLONNE = { gridTemplateColumns: "8mm 72mm repeat(4, 1fr)" } as const;

function testoArgomentoPulito(testo: string) {
  return testo.trim() || "Testo da inserire nell’ultima pagina";
}

function Titolo({ dati, parte }: { dati: DatiRegistro; parte: number }) {
  return (
    <div className="mb-2 text-center text-[11px] font-bold leading-tight">
      <p>{dati.titoloCorso}</p>
      <p>{dati.sottotitolo}</p>
      {nFogli(dati.kind) > 1 && <p>PARTE {parte + 1}</p>}
    </div>
  );
}

/** Pagina A4: elenco alunni in ordine alfabetico con le colonne delle 4 ore della parte. */
export function PaginaElenco({ dati, parte, set, setRiga }: PropsElenco) {
  const primo = parte * BLOCCHI_PER_FOGLIO;
  const blocchi = dati.blocchi.slice(primo, primo + BLOCCHI_PER_FOGLIO);
  return (
    <div className="flex h-full min-h-0 flex-col p-[10mm] text-[11px] leading-snug">
      <section aria-label="Elenco alunni" className="flex min-h-0 flex-1 flex-col">
        <Titolo dati={dati} parte={parte} />
        <div className="mb-0.5 flex items-end justify-between">
          <span className="ml-[10mm]">REGISTRO DEL GIORNO</span>
          {dati.righe.some((r) => r.asterisco) && (
            <span className="text-[9px]">* {dati.nSedute > 2 ? "non presente a tutte le sedute" : "presente a una sola seduta"} (vedi foglio assenti)</span>
          )}
          <span>
            {dati.codice}_1-{dati.righe.length}
          </span>
        </div>
        <div className="border border-black">
          <div className="grid h-[9mm] items-center" style={COLONNE}>
            <span className="text-center">n°</span>
            <span className="flex items-center gap-1 border-l border-black px-1 font-bold">
              <Campo
                label="Classe nell'intestazione"
                value={dati.classe}
                onChange={(v) => set({ classe: v })}
                className="w-16 font-bold"
              />{" "}
              cognome e nome
            </span>
            {blocchi.map((b, k) => (
              <span
                key={k}
                className="border-l border-black px-1 text-center text-[9px] leading-tight"
              >
                {b.data}
                <br />
                {b.dalle || b.alle ? `${b.dalle}-${b.alle}` : "\u00a0"}
              </span>
            ))}
          </div>
          {Array.from({ length: MAX_ALUNNI }, (_, i) => {
            const r = dati.righe[i];
            return (
              <div
                key={i}
                className="grid h-[6.2mm] items-center border-t border-gray-500"
                style={COLONNE}
              >
                <span className="text-center">{i + 1}</span>
                <span className="flex items-center gap-1 border-l border-black px-1">
                  <Campo
                    label={`Alunno ${i + 1}`}
                    value={r?.nome ?? ""}
                    onChange={(v) => setRiga(i, { nome: v })}
                    className="flex-1"
                  />
                  {r && r.nome && (dati.nSedute > 1 || r.asterisco) && (
                    <button
                      type="button"
                      aria-label={`Asterisco alunno ${i + 1}`}
                      aria-pressed={!!r.asterisco}
                      title="Non presente a tutte le sedute"
                      onClick={() => setRiga(i, { asterisco: !r.asterisco })}
                      className={r.asterisco ? "font-bold" : "text-gray-300 hover:text-black print:invisible"}
                    >
                      *
                    </button>
                  )}
                  <Campo
                    label={`Classe alunno ${i + 1}`}
                    value={r ? (r.classe ?? dati.classe) : ""}
                    onChange={(v) => setRiga(i, { classe: v === dati.classe ? null : v })}
                    className="w-14"
                  />
                </span>
                {blocchi.map((_, k) => (
                  <span key={k} className="h-full border-l border-black" />
                ))}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/** Pagina A4: le 4 ore di lezione della parte, firme, note ed esito. */
export function PaginaOre({ dati, parte, set, setBlocco }: PropsOre) {
  const primo = parte * BLOCCHI_PER_FOGLIO;
  const blocchi = dati.blocchi.slice(primo, primo + BLOCCHI_PER_FOGLIO);
  const toggleLezione = (i: number, b: Blocco, l: Lezione, on: boolean) =>
    setBlocco(i, { lezioni: on ? [...b.lezioni, l] : b.lezioni.filter((x) => x !== l) });
  const toggleArg = (i: number, b: Blocco, n: number, on: boolean) =>
    setBlocco(i, {
      argomenti: on
        ? [...b.argomenti, n].sort((x, y) => x - y)
        : b.argomenti.filter((x) => x !== n),
    });
  const argomentiSelezionati = new Set(dati.blocchi.flatMap((bl) => bl.argomenti));
  const chi = CORSI[dati.kind].partecipanti;
  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex h-full min-h-0 flex-col p-[10mm] text-[11px] leading-snug">
        <section aria-label="Ore di lezione" className="flex min-h-0 flex-1 flex-col gap-3">
          <Titolo dati={dati} parte={parte} />
          <p className="font-bold">{dati.organizzatore}</p>
          {blocchi.map((b, k) => {
            const i = primo + k;
            return (
              <div key={i} className="border border-black">
                <div className="grid grid-cols-4 border-b border-black">
                  {LEZIONI.map((l) => (
                    <div key={l.id} className="border-r border-black px-1 py-0.5 last:border-r-0">
                      <Spunta
                        checked={b.lezioni.includes(l.id)}
                        onChange={(v) => toggleLezione(i, b, l.id, v)}
                      >
                        {l.label}
                      </Spunta>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-black px-1 py-1">
                  <span className="mr-2">Argomento</span>
                  {dati.argomenti.map((a) => {
                    const giaSelezionato = argomentiSelezionati.has(a.n);
                    return (
                      <Tooltip key={a.extraId ?? a.n}>
                        <TooltipTrigger asChild>
                          <span tabIndex={0} className="inline-flex">
                            <Spunta
                              checked={b.argomenti.includes(a.n)}
                              onChange={(v) => toggleArg(i, b, a.n, v)}
                            >
                              {a.n};
                            </Spunta>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent
                          side="top"
                          className={
                            giaSelezionato
                              ? "max-w-xs border border-warning bg-warning text-warning-foreground print:hidden"
                              : "max-w-xs border border-border bg-popover text-popover-foreground print:hidden"
                          }
                        >
                          <p className="font-semibold">Argomento {a.n}</p>
                          <p>{testoArgomentoPulito(a.testo)}</p>
                          {giaSelezionato && (
                            <p className="mt-1 text-[11px] font-medium">Già selezionato</p>
                          )}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
                <div className="grid grid-cols-[30mm_1fr] border-b border-black">
                  <div className="border-r border-black px-1 py-0.5">
                    <Spunta checked={b.test} onChange={(v) => setBlocco(i, { test: v })}>
                      TEST
                    </Spunta>
                  </div>
                  <div className="flex items-center gap-1 px-1 py-0.5">
                    DATA{" "}
                    <Campo
                      label={`Data ora ${i + 1}`}
                      value={b.data}
                      onChange={(v) => setBlocco(i, { data: v })}
                      className="w-24"
                    />
                    dalle ore{" "}
                    <Campo
                      label={`Dalle ore ${i + 1}`}
                      value={b.dalle}
                      onChange={(v) => setBlocco(i, { dalle: v })}
                      className="w-12 text-center"
                    />
                    alle{" "}
                    <Campo
                      label={`Alle ore ${i + 1}`}
                      value={b.alle}
                      onChange={(v) => setBlocco(i, { alle: v })}
                      className="w-12 text-center"
                    />
                  </div>
                </div>
                <div className="grid h-[9mm] grid-cols-2">
                  <div className="border-r border-black px-1 py-0.5">
                    Firme: <span className="text-[9px]">(docente)</span>
                  </div>
                  <div className="px-1 py-0.5 text-[9px]">(Tutor)</div>
                </div>
              </div>
            );
          })}
          <div className="mt-auto border border-black">
            <div className="flex items-center gap-4 border-b border-black px-1 py-0.5">
              <span>Note</span>
              <Spunta
                checked={dati.esito === "tutti"}
                onChange={(v) => set({ esito: v ? "tutti" : "" })}
              >
                {chi === "alunni" ? "Tutti gli alunni" : "Tutti i partecipanti"} hanno superato il test e frequentato le ore minime richieste
              </Spunta>
            </div>
            <div className="border-b border-black px-1 py-0.5">
              <Spunta
                checked={dati.esito === "alcuni"}
                onChange={(v) => set({ esito: v ? "alcuni" : "" })}
              >
                i seguenti {chi} non hanno superato il test o non hanno una frequenza minima
                richiesta:
              </Spunta>
            </div>
            <div className="h-[9mm] border-b border-black">
              <Testo
                fisso
                label="Alunni non idonei"
                value={dati.esitoNomi}
                onChange={(v) => set({ esitoNomi: v })}
                className="h-full !border-0"
              />
            </div>
            <p className="px-1 py-0.5">
              N.B. LE ASSENZE SUPERIORI AL 10% DEL MONTE ORE DEL CORSO NON CONSENTONO IL RILASCIO
              DELL'ATTESTATO
            </p>
          </div>
        </section>
      </div>
    </TooltipProvider>
  );
}
