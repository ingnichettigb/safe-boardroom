/**
 * File:        PaginaAssenti.tsx
 * Percorso:    src/features/registro/PaginaAssenti.tsx
 * Ultima mod.: 24/12/2026
 * Modifiche:   Foglio assenti con il numero di posizione nel registro.
 * Scopo:       Foglio in aggiunta al registro: assenti di ogni seduta e alunni presenti a una sola seduta (*). Tutto modificabile.
 */
import { Testo } from "./campi";
import { BLOCCHI_PER_FOGLIO, type DatiRegistro } from "./corsi";

export function PaginaAssenti({ dati, set }: { dati: DatiRegistro; set: (p: Partial<DatiRegistro>) => void }) {
  const sedute = Array.from({ length: dati.nSedute }, (_, k) => k);
  const unaSola = dati.righe.flatMap((r, i) => (r.asterisco && r.nome ? [`${i + 1}. ${r.nome}`] : []));
  const setAssenti = (k: number, v: string) => set({ assenti: sedute.map((i) => (i === k ? v : (dati.assenti[i] ?? ""))) });
  return (
    <div className="flex h-full min-h-0 flex-col p-[10mm] text-[11px] leading-snug">
      <section aria-label="Foglio assenti" className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="text-center font-bold leading-tight">
          <p>{dati.titoloCorso}</p>
          <p>{dati.sottotitolo}</p>
          <p className="mt-2 text-[13px]">FOGLIO ASSENTI</p>
          <p className="font-normal">
            {dati.classe} · {dati.codice}
          </p>
        </div>
        {sedute.map((k) => (
          <div key={k} className="border border-black">
            <p className="border-b border-black px-1 py-0.5 font-bold">
              Assenti alla seduta {k + 1}
              {dati.blocchi[k * BLOCCHI_PER_FOGLIO]?.data ? ` del ${dati.blocchi[k * BLOCCHI_PER_FOGLIO]?.data}` : ""}
            </p>
            <div className={dati.nSedute > 2 ? "h-[52mm]" : "h-[75mm]"}>
              <Testo fisso label={`Assenti seduta ${k + 1}`} value={dati.assenti[k] ?? ""} onChange={(v) => setAssenti(k, v)} className="h-full !border-0" />
            </div>
          </div>
        ))}
        {dati.nSedute > 1 && (
          <div className="border border-black">
            <p className="border-b border-black px-1 py-0.5 font-bold">* {dati.nSedute > 2 ? "Non presenti a tutte le sedute" : "Presenti a una sola seduta"} (segnati con * nell'elenco)</p>
            <p className="min-h-[20mm] whitespace-pre-line px-1 py-0.5">{unaSola.length ? unaSola.join("\n") : "Nessuno."}</p>
          </div>
        )}
      </section>
    </div>
  );
}
