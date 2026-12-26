/* ==========================================================================
 * Titolo:         CalendarioMensile.tsx
 * Revisione:      02
 * Data revisione: 26/12/2026
 * Percorso:       src/features/agenda/CalendarioMensile.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Agenda (fase 3): griglia del mese.
 *                 02: incontri su due righe (classe/codice e orario), mai tagliati;
 *                     su schermi stretti la griglia scorre in orizzontale.
 * ========================================================================== */
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dataIt } from "@/features/date-previste/testo/testo";
import { fasciaOraria, nomeIncontro, type Incontro } from "./agenda";
import { nomeMese, settimaneDelMese, spostaMese } from "./calendario";

const GIORNI = ["Lun", "Mar", "Mer", "Gio", "Ven", "Sab", "Dom"];

/** Senza classe e codice il nome è un titolo libero: solo quello può essere abbreviato. */
const soloTitolo = (i: Incontro) => !i.riferimento.class_name && !i.riferimento.course_code;

type Props = {
  mese: string;
  incontri: readonly Incontro[];
  oggi: string;
  scelto: string;
  onMese: (mese: string) => void;
  onScelto: (giorno: string) => void;
};

export function CalendarioMensile({ mese, incontri, oggi, scelto, onMese, onScelto }: Props) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="outline"
          size="sm"
          aria-label="Mese precedente"
          onClick={() => onMese(spostaMese(mese, -1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h2 className="text-xl font-bold capitalize" aria-live="polite">
          {nomeMese(mese)}
        </h2>
        <Button
          variant="outline"
          size="sm"
          aria-label="Mese successivo"
          onClick={() => onMese(spostaMese(mese, 1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="mt-4 overflow-x-auto pb-1">
        <div className="min-w-[40rem] p-0.5">
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted-foreground">
            {GIORNI.map((g) => (
              <div key={g}>{g}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {settimaneDelMese(mese)
              .flat()
              .map((giorno, k) => {
                if (!giorno) return <div key={`vuota-${k}`} />;
                const suoi = incontri.filter((i) => i.data === giorno);
                return (
                  <button
                    key={giorno}
                    type="button"
                    aria-pressed={giorno === scelto}
                    aria-label={`${dataIt(giorno)}: ${suoi.length} incontri`}
                    onClick={() => onScelto(giorno)}
                    className={`flex min-h-20 min-w-0 cursor-pointer flex-col items-stretch gap-1 rounded-md border bg-card p-1 text-left hover:bg-accent ${giorno === scelto ? "ring-2 ring-ring" : ""}`}
                  >
                    <span
                      className={`text-xs ${giorno === oggi ? "font-bold text-primary" : "text-muted-foreground"}`}
                    >
                      {Number(giorno.slice(8))}
                    </span>
                    {suoi.slice(0, 3).map((i) => (
                      <span
                        key={i.chiave}
                        className={`block rounded-sm bg-secondary px-1 py-0.5 ${i.stato === "cestino" ? "line-through" : ""}`}
                      >
                        <span
                          className={`break-words text-xs font-medium leading-tight ${soloTitolo(i) ? "line-clamp-2" : "block"}`}
                        >
                          {nomeIncontro(i)}
                        </span>
                        {fasciaOraria(i) && (
                          <span className="block text-[11px] tabular-nums text-muted-foreground">
                            {fasciaOraria(i)}
                          </span>
                        )}
                      </span>
                    ))}
                    {suoi.length > 3 && (
                      <span className="text-xs text-muted-foreground">+{suoi.length - 3}</span>
                    )}
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
