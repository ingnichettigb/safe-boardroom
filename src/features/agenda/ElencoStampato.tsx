/* ==========================================================================
 * Titolo:         ElencoStampato.tsx
 * Revisione:      01
 * Data revisione: 26/12/2026
 * Percorso:       src/features/agenda/ElencoStampato.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Elenco stampato degli incontri (spostato da AgendaPage.tsx),
 *                 usato dalla stampa dell'elenco e da quella del mese.
 * ========================================================================== */
import { dataIt } from "@/features/date-previste/testo/testo";
import { etichettaCorso } from "@/features/registro/sedute";
import { nomeIncontro, type Incontro } from "./agenda";

export function ElencoStampato({ titolo, righe }: { titolo: string; righe: readonly Incontro[] }) {
  return (
    <div className="mt-5">
      <h2 className="text-lg font-bold">{titolo}</h2>
      <ul>
        {righe.map((i) => (
          <li key={i.chiave} className="break-inside-avoid border-b border-note-ink py-1">
            <strong>{dataIt(i.data) || "Data da decidere"}</strong>
            {[
              i.dalle && i.alle ? `${i.dalle}–${i.alle}` : "",
              nomeIncontro(i),
              etichettaCorso({
                course_kind: i.riferimento.course_kind ?? null,
                sitting: i.seduta,
              }),
              i.aula,
              i.stato === "cestino" ? "seduta nel cestino" : "",
            ]
              .filter(Boolean)
              .map((x) => ` · ${x}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
