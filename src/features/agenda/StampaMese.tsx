/* ==========================================================================
 * Titolo:         StampaMese.tsx
 * Revisione:      01
 * Data revisione: 26/12/2026
 * Percorso:       src/features/agenda/StampaMese.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Stampa del mese: calendario su un foglio A4 orizzontale (max 3
 *                 incontri per giorno, poi +N); elenco completo dalla pagina 2.
 * ========================================================================== */
import { fasciaOraria, nomeIncontro, type Incontro } from "./agenda";
import { nomeMese, settimaneDelMese } from "./calendario";
import { ElencoStampato } from "./ElencoStampato";

const GIORNI = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];
/** Presente solo mentre è montata la stampa del mese: l'elenco resta com'era. */
const CSS_PAGINA = "@media print { @page { size: A4 landscape; margin: 8mm; } }";

export function StampaMese({ incontri, mese }: { incontri: readonly Incontro[]; mese: string }) {
  const delMese = incontri
    .filter((i) => i.data.startsWith(mese))
    .sort((a, b) => `${a.data} ${a.dalle}`.localeCompare(`${b.data} ${b.dalle}`));
  return (
    <section className="hidden bg-paper text-note-ink print:block">
      <style>{CSS_PAGINA}</style>
      <h1 className="text-xl font-bold capitalize">Agenda · {nomeMese(mese)}</h1>
      <table className="mt-2 w-full table-fixed break-inside-avoid border-collapse">
        <thead>
          <tr>
            {GIORNI.map((g) => (
              <th key={g} className="border border-note-ink py-0.5 text-xs">
                {g}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {settimaneDelMese(mese).map((settimana, k) => (
            <tr key={k} className="break-inside-avoid">
              {settimana.map((g, n) => {
                const suoi = g ? delMese.filter((i) => i.data === g) : [];
                return (
                  <td key={n} className="h-24 border border-note-ink p-0.5 align-top text-[10px]">
                    {g && <strong className="block leading-none">{Number(g.slice(8))}</strong>}
                    {suoi.slice(0, 3).map((i) => (
                      <div
                        key={i.chiave}
                        className={`mt-px leading-[1.1] ${i.stato === "cestino" ? "line-through" : ""}`}
                      >
                        <div
                          className={`break-words font-semibold ${!i.riferimento.class_name && !i.riferimento.course_code ? "line-clamp-1" : ""}`}
                        >
                          {nomeIncontro(i)}
                        </div>
                        {fasciaOraria(i) && <div className="tabular-nums">{fasciaOraria(i)}</div>}
                      </div>
                    ))}
                    {suoi.length > 3 && <div className="leading-none">+{suoi.length - 3}</div>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {delMese.length > 0 && (
        <div className="break-before-page text-sm">
          <ElencoStampato titolo="Incontri del mese" righe={delMese} />
        </div>
      )}
    </section>
  );
}
