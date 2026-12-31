/* ==========================================================================
 * Titolo:         PaginaCopertina.tsx
 * Revisione:      03
 * Data revisione: 31/12/2026
 * Percorso:       src/features/registro/PaginaCopertina.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Domanda «Per i prossimi registri / Solo per questo» sugli argomenti modificati.
 *                 31/12/2026: firma del formatore sulla riga del Docente.
 * ========================================================================== */
import { Plus, X } from "lucide-react";
import { Campo, Testo } from "./campi";
import { CORSI, type DatiRegistro } from "./corsi";
import { TitoloCorso } from "./TitoloCorso";
import intestazione from "./assets/intestazione-aselli.png";

type Props = {
  dati: DatiRegistro;
  set: (p: Partial<DatiRegistro>) => void;
  setArgomento: (n: number, p: { testo?: string }) => void;
  onAggiungiArgomento: () => void;
  onRimuoviArgomento: (n: number) => void;
  busy: boolean;
};

const FIRMA = "inline-block h-4 w-52 border-b border-cornice align-bottom";

/** Pagina A4 di copertina: prima pagina del registro. */
export function PaginaCopertina({ dati, set, firmaDocenteImg }: Pick<Props, "dati" | "set"> & { firmaDocenteImg?: string | null }) {
  const def = CORSI[dati.kind];

  return (
    <section
      className="flex h-full flex-col justify-between px-[14mm] pb-[36mm] pt-[12mm] text-center text-[13px] leading-loose"
      aria-label="Prima pagina: copertina"
    >
      <div>
        <img
          src={dati.intestazione || intestazione}
          alt="Intestazione del Liceo Scientifico Statale Gaspare Aselli"
          className="mx-auto w-[150mm]"
        />
        <div className="mx-auto mt-1 flex w-[150mm] items-center justify-between px-6 font-bold">
          <Campo
            label="Classe"
            value={dati.classe}
            onChange={(v) => set({ classe: v })}
            className="w-64"
          />
          <Campo
            label="Etichetta corso"
            value={dati.etichetta}
            onChange={(v) => set({ etichetta: v })}
            className="w-28 text-right"
          />
        </div>
      </div>

      <div className="space-y-1">
        <Campo
          label="Titolo del corso"
          value={dati.titoloCorso}
          onChange={(v) => set({ titoloCorso: v })}
          className="w-full text-center text-[14px] font-bold text-red-600"
        />
        <Campo
          label="Sottotitolo"
          value={dati.sottotitolo}
          onChange={(v) => set({ sottotitolo: v })}
          className="w-full text-center text-[19px] font-bold"
        />
        <Campo
          label="Accordo"
          value={dati.accordo}
          onChange={(v) => set({ accordo: v })}
          className="w-full text-center"
        />
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-center gap-6">
          {def.monteOre !== null && (
            <span className="flex items-center gap-1">
              Monte ore corso{" "}
              <Campo
                label="Monte ore"
                value={dati.monteOre}
                onChange={(v) => set({ monteOre: v })}
                className="w-10 text-center"
              />
            </span>
          )}
          <span className="flex items-center gap-1">
            Periodo di svolgimento del corso{" "}
            <Campo
              label="Periodo"
              value={dati.periodo}
              onChange={(v) => set({ periodo: v })}
              className="w-44 text-center"
            />
          </span>
        </div>
        <div className="flex items-center justify-center gap-1">
          {def.monteOre !== null && <span>Settore di riferimento</span>}
          <Campo
            label="ATECO"
            value={dati.ateco}
            onChange={(v) => set({ ateco: v })}
            className="w-72 text-center font-bold text-red-600"
          />
        </div>
      </div>

      <div className="space-y-1 font-bold">
        <p>Soggetto che ha organizzato il corso</p>
        <Campo
          label="Soggetto organizzatore"
          value={dati.organizzatore}
          onChange={(v) => set({ organizzatore: v })}
          className="w-full text-center"
        />
        <Campo
          label="Sede del corso"
          value={dati.sede}
          onChange={(v) => set({ sede: v })}
          className="w-full text-center"
        />
      </div>

      <p className="flex items-center justify-center gap-2">
        N° progressivo di registrazione{" "}
        <Campo
          label="Codice"
          value={dati.codice}
          onChange={(v) => set({ codice: v })}
          className="w-44 text-center font-bold"
        />
      </p>

      <div className="space-y-[6mm]">
        {def.tutor && (
          <p className="flex items-end justify-center gap-2">
            Tutor :{" "}
            <Campo
              label="Tutor"
              value={dati.tutor}
              onChange={(v) => set({ tutor: v })}
              className="w-56"
            />
          </p>
        )}
        <p className="flex items-end justify-center gap-2">
          {def.tutor && "Docente :"}
          <Campo
            label="Docente"
            value={dati.docente}
            onChange={(v) => set({ docente: v })}
            className="w-56 text-center"
          />
          <span className={`${FIRMA} relative`}>
            {firmaDocenteImg && (
              // Fuori dal flusso: la pagina A4 non si allunga.
              <img data-firma src={firmaDocenteImg} alt="Firma del formatore" className="absolute bottom-0 left-0 h-10 w-full object-contain" />
            )}
          </span>
        </p>
        <p className="text-left">
          Soggetto organizzatore del corso{" "}
          <span className="text-[11px]">(firma del responsabile)</span>
        </p>
        <p className="flex items-end justify-center gap-2 font-bold">
          Datore di Lavoro{" "}
          <Campo
            label="Datore di lavoro"
            value={dati.datore}
            onChange={(v) => set({ datore: v })}
            className="w-64"
          />
          <span className={FIRMA} />
        </p>
        <p className="flex items-end justify-center gap-6">
          <span className="flex items-end gap-1">
            <b>Luogo</b>{" "}
            <Campo
              label="Luogo"
              value={dati.luogo}
              onChange={(v) => set({ luogo: v })}
              className="w-36"
            />
          </span>
          {def.dataFirma && (
            <span className="flex items-end gap-1 font-bold">
              Data <span className="inline-block h-4 w-32 border-b border-cornice" />
            </span>
          )}
        </p>
      </div>
    </section>
  );
}

/** Pagina A4 con gli argomenti del corso e la durata: ultima pagina del registro. */
export function PaginaArgomenti({
  dati,
  set,
  setArgomento,
  onAggiungiArgomento,
  onRimuoviArgomento,
  busy,
  daDecidere,
  onMemorizza,
  onAnnullaTesto,
}: Props & { daDecidere: ReadonlySet<number>; onMemorizza: (n: number, perTutti: boolean) => void; onAnnullaTesto: (n: number) => void }) {
  const sceltaDurata = dati.durataRighe.length > 1;
  const dueColonne = dati.argomenti.length > 15;
  const setDurata = (i: number, v: string) =>
    set({ durataRighe: dati.durataRighe.map((r, k) => (k === i ? v : r)) });

  return (
    <section
      className="flex h-full flex-col gap-3 p-[12mm] text-[11px] leading-snug"
      aria-label="Ultima pagina: argomenti del corso"
    >
      <TitoloCorso kind={dati.kind} titolo={dati.titoloCorso} sottotitolo={dati.sottotitolo} accordo={dati.accordo} />
      <Campo
        label="Titolo laterale"
        value={dati.titoloLato}
        onChange={(v) => set({ titoloLato: v })}
        className="w-full text-[12px] font-bold"
      />
      <Testo label="Testo normativo" value={dati.norma} onChange={(v) => set({ norma: v })} />
      <p className="mt-2 font-bold">Contenuti:</p>
      <ul className={dueColonne ? "columns-2 gap-6" : ""}>
        {dati.argomenti.map((a) => (
          <li key={a.extraId ?? a.n} className={`mb-0.5 flex break-inside-avoid items-start gap-1 ${a.trattato ? "" : "print:hidden"}`}>
            <input
              type="checkbox"
              aria-label={`Argomento ${a.n} trattato (si spunta dalle ore di lezione)`}
              checked={a.trattato}
              onChange={() => {}}
              tabIndex={-1}
              className="pointer-events-none mt-0.5 h-3.5 w-3.5 shrink-0 accent-cornice"
            />
            <span className="shrink-0">{a.n})</span>
            <div className="min-w-0 flex-1">
              <Testo
                label={`Testo argomento ${a.n}`}
                value={a.testo}
                onChange={(v) => setArgomento(a.n, { testo: v })}
                className={a.trattato ? "" : "text-gray-400"}
              />
              {!a.trattato && (
                <span className="px-0.5 text-[10px] italic text-gray-500">non trattato</span>
              )}
              {daDecidere.has(a.n) && (
                <div role="alert" className="my-1 flex flex-wrap items-center gap-1 rounded border border-amber-500 bg-amber-50 p-1 text-[10px] text-black print:hidden">
                  <span className="font-semibold">Memorizzare la modifica?</span>
                  <button type="button" className="rounded border border-gray-500 px-1.5 py-0.5" onClick={() => onMemorizza(a.n, true)}>Per i prossimi registri</button>
                  <button type="button" className="rounded border border-gray-500 px-1.5 py-0.5" onClick={() => onMemorizza(a.n, false)}>Solo per questo</button>
                  <button type="button" className="px-1 underline" onClick={() => onAnnullaTesto(a.n)}>Annulla</button>
                </div>
              )}
            </div>
            {a.extraId && (
              <button
                type="button"
                disabled={busy}
                aria-label={`Rimuovi argomento ${a.n}`}
                title="Rimuovi argomento aggiunto"
                onClick={() => onRimuoviArgomento(a.n)}
                className="shrink-0 text-muted-foreground hover:text-destructive disabled:opacity-50 print:hidden"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={busy}
        onClick={onAggiungiArgomento}
        className="inline-flex w-fit items-center gap-1 rounded border border-dashed border-border px-2 py-1 text-[11px] disabled:opacity-50 print:hidden"
      >
        <Plus className="h-3.5 w-3.5" /> Aggiungi argomento
      </button>
      <div className="mt-auto">
        <Campo
          label="Titolo durata"
          value={dati.durataTitolo}
          onChange={(v) => set({ durataTitolo: v })}
          className="font-bold"
        />
        {dati.durataRighe.map((r, i) => (
          <div key={i} className="flex items-center gap-1">
            {sceltaDurata && (
              <input
                type="checkbox"
                aria-label={`Durata: ${r}`}
                checked={dati.durataSel === i}
                onChange={() => set({ durataSel: dati.durataSel === i ? -1 : i })}
                className="h-3.5 w-3.5 accent-cornice"
              />
            )}
            <Campo
              label={`Riga durata ${i + 1}`}
              value={r}
              onChange={(v) => setDurata(i, v)}
              className="flex-1"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
