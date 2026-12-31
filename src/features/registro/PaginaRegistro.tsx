/* ==========================================================================
 * Titolo:         PaginaRegistro.tsx
 * Revisione:      04
 * Data revisione: 31/12/2026
 * Percorso:       src/features/registro/PaginaRegistro.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Evidenzia le righe degli omonimi da risolvere.
 *                 29/12/2026: nota sui presenti e titolo della classe su due righe.
 *                 31/12/2026: firma del formatore nelle ore con argomenti spuntati.
 * ========================================================================== */
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Campo, Spunta, Testo } from "./campi";
import {
  CORSI,
  LEZIONI,
  MAX_ALUNNI,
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
type PropsElenco = Pick<Props, "dati" | "parte" | "set"> & { spunte: boolean[][][]; onSpunta: (riga: number, giorno: number, ora: number) => void; evidenzia?: ReadonlySet<number> };
type PropsOre = Pick<Props, "dati" | "parte" | "set" | "setBlocco"> & {
  firmaDocenteImg?: string | null;
};

const colonne = (n: number) => ({ gridTemplateColumns: `8mm 72mm repeat(${n}, 1fr)` });

import { TitoloCorso } from "./TitoloCorso";

function testoArgomentoPulito(testo: string) {
  return testo.trim() || "Testo da inserire nell’ultima pagina";
}

function Titolo({ dati, parte }: { dati: DatiRegistro; parte: number }) {
  return (
    <div className="mb-2 text-center text-[11px] font-bold leading-tight">
      <TitoloCorso kind={dati.kind} titolo={dati.titoloCorso} sottotitolo={dati.sottotitolo} accordo={dati.accordo} />
      {dati.oreSedute.length > 1 && <p>PARTE {parte + 1}</p>}
    </div>
  );
}

/** Pagina A4: elenco alunni in ordine alfabetico con le colonne delle ore della parte. */
export function PaginaElenco({ dati, parte, set, spunte, onSpunta, evidenzia }: PropsElenco) {
  const primo = dati.oreSedute.slice(0, parte).reduce((a, b) => a + b, 0);
  const blocchi = dati.blocchi.slice(primo, primo + (dati.oreSedute[parte] ?? 0));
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
        <div className="border border-cornice">
          <div className="grid h-[9mm] items-center" style={colonne(blocchi.length)}>
            <span className="text-center">n°</span>
            <span className="flex items-center gap-1 border-l border-cornice px-1 font-bold">
              <span className="w-[39mm] shrink-0">
                <Testo
                  label="Classe nell'intestazione"
                  value={dati.classe}
                  onChange={(v) => set({ classe: v })}
                  className="text-[11px] font-bold leading-tight"
                />
              </span>{" "}
              <span className="whitespace-nowrap">cognome e nome</span>
            </span>
            {blocchi.map((b, k) => (
              <span
                key={k}
                className="border-l border-cornice px-1 text-center text-[9px] leading-tight"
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
                className={`grid h-[6.2mm] items-center border-t border-cornice ${evidenzia?.has(i) ? "bg-warning/30 print:bg-transparent" : ""}`}
                style={colonne(blocchi.length)}
              >
                <span className="text-center">{i + 1}</span>
                <span className="flex items-center gap-1 border-l border-cornice px-1">
                  <span className="flex-1 truncate">{r?.nome}{r?.asterisco ? " *" : ""}</span>
                  <span className="shrink-0 whitespace-nowrap text-[10px]">{r ? (r.classe ?? dati.classe) : ""}</span>
                </span>
                {blocchi.map((_, k) => {
                  const ora = spunte[i]?.[parte]?.[k];
                  if (ora === undefined) return <span key={k} className="h-full border-l border-cornice" />;
                  return (
                    <button key={k} type="button" aria-pressed={ora} aria-label={`${r?.nome}, giorno ${parte + 1}, ora ${k + 1}`} onClick={() => onSpunta(i, parte, k)}
                      className="h-full border-l border-cornice text-center text-[14px] font-bold leading-none text-green-600" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
                      {ora ? "✓" : ""}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/** Pagina A4: le ore di lezione della parte, firme, note ed esito. */
export function PaginaOre({ dati, parte, set, setBlocco, firmaDocenteImg }: PropsOre) {
  const primo = dati.oreSedute.slice(0, parte).reduce((a, b) => a + b, 0);
  const blocchi = dati.blocchi.slice(primo, primo + (dati.oreSedute[parte] ?? 0));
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
              <div key={i} className="border border-cornice">
                <div className="grid grid-cols-4 border-b border-cornice">
                  {LEZIONI.map((l) => (
                    <div key={l.id} className="border-r border-cornice px-1 py-0.5 last:border-r-0">
                      <Spunta
                        checked={b.lezioni.includes(l.id)}
                        onChange={(v) => toggleLezione(i, b, l.id, v)}
                      >
                        {l.label}
                      </Spunta>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-cornice px-1 py-1">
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
                <div className="grid grid-cols-[30mm_1fr] border-b border-cornice">
                  <div className="border-r border-cornice px-1 py-0.5">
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
                  <div className="flex min-w-0 items-center gap-2 overflow-hidden border-r border-cornice px-1 py-0.5">
                    <span className="shrink-0">Firme: <span className="text-[9px]">(docente)</span></span>
                    {firmaDocenteImg && b.argomenti.length > 0 && (
                      <img data-firma src={firmaDocenteImg} alt="Firma del formatore" className="h-[7mm] min-w-0 max-w-[42mm] flex-1 object-contain object-left" />
                    )}
                  </div>
                  <div className="px-1 py-0.5 text-[9px]">(Tutor)</div>
                </div>
              </div>
            );
          })}
          <div className="mt-auto border border-cornice">
            <div className="flex items-center gap-4 border-b border-cornice px-1 py-0.5">
              <span>Note</span>
              <Spunta
                checked={dati.esito === "tutti"}
                onChange={(v) => set({ esito: v ? "tutti" : "" })}
              >
                {chi === "alunni" ? "Tutti gli alunni presenti" : "Tutti i partecipanti presenti"} hanno superato il test e frequentato le ore minime richieste
              </Spunta>
            </div>
            <div className="border-b border-cornice px-1 py-0.5">
              <Spunta
                checked={dati.esito === "alcuni"}
                onChange={(v) => set({ esito: v ? "alcuni" : "" })}
              >
                i seguenti {chi} non hanno superato il test o non hanno una frequenza minima
                richiesta:
              </Spunta>
            </div>
            <div className="min-h-[9mm] border-b border-cornice">
              <Testo
                label="Alunni non idonei"
                value={dati.esitoNomi}
                onChange={(v) => set({ esitoNomi: v })}
                className="!border-0 text-[10px] leading-tight"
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
