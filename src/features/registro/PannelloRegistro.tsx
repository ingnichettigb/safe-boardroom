/* ==========================================================================
 * Titolo:         PannelloRegistro.tsx
 * Revisione:      02
 * Data revisione: 29/12/2026
 * Percorso:       src/features/registro/PannelloRegistro.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Registro presenze con ore spuntate, ordine confermabile, limite 35 e subentro.
 *                 02: test sotto il 70% (promosso o bocciato) e test mancanti.
 * ========================================================================== */
import { Button } from "@/components/ui/button";
import type { EsitoRiga, RigaReg, Salvato, Scelta } from "./ordine";
import type { Recupero, riepilogoTest } from "./superamento";

type Props = { righe: RigaReg[]; esiti: EsitoRiga[]; svolti: boolean[]; s: Salvato; onConferma: () => void; onRevoca: () => void; onEsito: (e: NonNullable<Salvato["esiti"]>) => void; prove?: ReturnType<typeof riepilogoTest> | undefined; onRecupero: (key: string, r: Recupero) => void };

/** Conferma del giorno e decisione sugli alunni oltre il 10%. Non va in stampa. */
export function PannelloRegistro({ righe, esiti, svolti, s, onConferma, onRevoca, onEsito, prove, onRecupero }: Props) {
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
      {!!prove?.mancanti.length && (
        <p role="alert" className="font-semibold text-warning">
          Test non registrato (forse cartaceo da inserire), attestato escluso: {prove.mancanti.join("; ")}
        </p>
      )}
      {prove?.voci.filter((v) => v.stato === "bocciato" || v.stato === "promosso" || v.stato === "da_interrogare").map((v) => (
        <div key={v.key} className="flex flex-wrap items-center gap-2">
          <span className={v.stato === "da_interrogare" ? "font-semibold text-warning" : ""}>{v.nome}: test {v.voto}, sotto il 70%{v.stato === "da_interrogare" ? " · da interrogare" : ""}</span>
          {([["promosso", "Promosso dopo interrogazione"], ["bocciato", "Bocciato"]] as const).map(([k, etichetta]) => (
            <Button key={k} size="sm" variant={v.stato === k ? "default" : "outline"} aria-pressed={v.stato === k} onClick={() => onRecupero(v.key, k)}>{etichetta}</Button>
          ))}
        </div>
      ))}
    </section>
  );
}
