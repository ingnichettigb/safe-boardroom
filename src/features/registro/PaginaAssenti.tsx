/* ==========================================================================
 * Titolo:         PaginaAssenti.tsx
 * Revisione:      03
 * Data revisione: 26/12/2026 20:46
 * Percorso:       src/features/registro/PaginaAssenti.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Foglio in aggiunta al registro: assenti di ogni seduta, aggiunti e
 *                 presenti a una sola seduta (*).
 * Modifiche:      Foglio assenti con il numero di posizione nel registro.
 *                 02: riquadro «Aggiunti» dopo gli assenti.
 *                 03: aggiunti su una colonna fino a 8, su due oltre.
 * ========================================================================== */
import { Testo } from "./campi";
import { TitoloCorso } from "./TitoloCorso";
import { type DatiRegistro } from "./corsi";

export function PaginaAssenti({ dati, set }: { dati: DatiRegistro; set: (p: Partial<DatiRegistro>) => void }) {
  const sedute = Array.from({ length: dati.nSedute }, (_, k) => k);
  const unaSola = dati.righe.flatMap((r, i) => (r.asterisco && r.nome ? [`${i + 1}. ${r.nome}`] : []));
  const setAssenti = (k: number, v: string) => set({ assenti: sedute.map((i) => (i === k ? v : (dati.assenti[i] ?? ""))) });
  return (
    <div className="flex h-full min-h-0 flex-col p-[10mm] text-[11px] leading-snug">
      <section aria-label="Foglio assenti" className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="text-center font-bold leading-tight">
          <TitoloCorso kind={dati.kind} titolo={dati.titoloCorso} sottotitolo={dati.sottotitolo} accordo={dati.accordo} />
          <p className="mt-2 text-[13px]">FOGLIO ASSENTI</p>
          <p className="font-normal">
            {dati.classe} · {dati.codice}
          </p>
        </div>
        {sedute.map((k) => (
          <div key={k} className="border border-cornice">
            <p className="border-b border-cornice px-1 py-0.5 font-bold">
              Assenti alla seduta {k + 1}
              {dati.blocchi.find((b) => b.seduta === k)?.data ? ` del ${dati.blocchi.find((b) => b.seduta === k)?.data}` : ""}
            </p>
            <div className={dati.nSedute > 2 ? "h-[52mm]" : "h-[75mm]"}>
              <Testo fisso label={`Assenti seduta ${k + 1}`} value={dati.assenti[k] ?? ""} onChange={(v) => setAssenti(k, v)} className="h-full !border-0" />
            </div>
          </div>
        ))}
        <div className="border border-cornice">
          <p className="border-b border-cornice px-1 py-0.5 font-bold">Aggiunti: {dati.aggiunti?.length ?? 0}</p>
          <div className={`min-h-[20mm] px-1 py-0.5 ${(dati.aggiunti?.length ?? 0) > 8 ? "columns-2" : ""}`}>
            {dati.aggiunti?.length ? dati.aggiunti.map((a) => <p key={a}>{a}</p>) : <p>Nessuno.</p>}
          </div>
        </div>
        {dati.nSedute > 1 && (
          <div className="border border-cornice">
            <p className="border-b border-cornice px-1 py-0.5 font-bold">* {dati.nSedute > 2 ? "Non presenti a tutte le sedute" : "Presenti a una sola seduta"} (segnati con * nell'elenco)</p>
            <p className="min-h-[20mm] whitespace-pre-line px-1 py-0.5">{unaSola.length ? unaSola.join("\n") : "Nessuno."}</p>
          </div>
        )}
      </section>
    </div>
  );
}
