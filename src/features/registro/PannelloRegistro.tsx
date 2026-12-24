/* ==========================================================================
 * Titolo:         PannelloRegistro.tsx
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/registro/PannelloRegistro.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Registro presenze con ore spuntate, ordine confermabile, limite 35 e subentro.
 * ========================================================================== */
import { Button } from "@/components/ui/button";
import type { EsitoRiga, RigaReg, Salvato, Scelta } from "./ordine";

type Props = { righe: RigaReg[]; esiti: EsitoRiga[]; svolti: boolean[]; s: Salvato; onConferma: () => void; onRevoca: () => void; onEsito: (e: NonNullable<Salvato["esiti"]>) => void };

/** Conferma del giorno e decisione sugli alunni oltre il 10%. Non va in stampa. */
export function PannelloRegistro({ righe, esiti, svolti, s, onConferma, onRevoca, onEsito }: Props) {
  const confermati = s.confermati ?? 0;
  const metti = (key: string, scelta: Scelta, giorni?: boolean[]) => onEsito({ ...s.esiti, [key]: { scelta, ...(giorni ? { giorni } : {}) } });
  return (
    <section className="space-y-2 border-b px-6 py-3 text-sm print:hidden">
      <div className="flex flex-wrap items-center gap-2">
        <b>Ordine del registro:</b> <span>giorni confermati {confermati}</span>
        {svolti[confermati] && <Button size="sm" onClick={onConferma}>Conferma registro giorno {confermati + 1}</Button>}
        {confermati > 0 && <Button size="sm" variant="outline" onClick={onRevoca}>Revoca giorno {confermati}</Button>}
      </div>
      {righe.map((r, i) => {
        const e = esiti[i]!;
        if (!e.oltre) return null;
        return (
          <div key={r.key} className="flex flex-wrap items-center gap-2">
            <span className={e.esito === "da_decidere" ? "font-semibold text-warning" : ""}>{i + 1}. {r.nome}: perse {e.perse} ore{e.esito === "da_decidere" ? " · da decidere" : ""}</span>
            {(["presente", "assente", "parziale"] as const).map((v) => (
              <Button key={v} size="sm" variant={e.esito === v ? "default" : "outline"} aria-pressed={e.esito === v} onClick={() => metti(r.key, v)}>{v[0]!.toUpperCase() + v.slice(1)}</Button>
            ))}
            {e.esito === "parziale" && (
              <>
                {svolti.map((fatto, g) => fatto && (
                  <label key={g} className="flex items-center gap-1">
                    <input type="checkbox" checked={!!e.giorniRiconosciuti[g]} onChange={(ev) => metti(r.key, "parziale", svolti.map((_, k) => (k === g ? ev.target.checked : !!e.giorniRiconosciuti[k])))} /> Giorno {g + 1}
                  </label>
                ))}
                <b>{e.oreRiconosciute} ore</b>
              </>
            )}
          </div>
        );
      })}
    </section>
  );
}
