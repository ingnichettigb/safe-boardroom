/* ==========================================================================
 * Titolo:         superamento.ts
 * Revisione:      01
 * Data revisione: 29/12/2026
 * Percorso:       src/features/registro/superamento.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Chi ha superato il test (almeno il 70%) e chi non è in regola.
 * Modifiche:      Prima emissione.
 * ========================================================================== */
import { chiaveNome } from "@/features/alunni/anagrafica";
import type { EsitoRiga, RigaReg } from "./ordine";

/** Decisione del formatore dopo l'interrogazione di chi è sotto soglia. */
export type Recupero = "promosso" | "bocciato";
export type PersonaTest = { cf: string | undefined; nomi: readonly string[]; score: number; domande: number };
export type StatoTest = "superato" | "promosso" | "bocciato" | "da_interrogare" | "mancante";

/** Almeno il 70% delle risposte, arrotondato per eccesso (21 su 30). */
export const superaTest = (score: number, domande: number) => domande > 0 && score * 10 >= domande * 7;

function trova(r: RigaReg, persone: readonly PersonaTest[]): PersonaTest | undefined {
  const cf = (r.cf ?? (r.iscritto ? r.key : "")).toUpperCase();
  const perCf = cf ? persone.find((p) => p.cf === cf) : undefined;
  if (perCf) return perCf;
  const nomi = [r.nome, ...(r.alias ? [r.alias] : [])].map(chiaveNome);
  const trovate = persone.filter((p) => !(cf && p.cf) && p.nomi.some((n) => nomi.includes(n)));
  // Due persone con lo stesso nome: meglio segnalare il test come mancante che indovinare.
  return trovate.length === 1 ? trovate[0] : undefined;
}

export function riepilogoTest(
  righe: readonly RigaReg[],
  esiti: readonly Pick<EsitoRiga, "esito" | "frequentate">[],
  persone: readonly PersonaTest[],
  recupero: Record<string, Recupero> = {},
) {
  const voci = righe.map((r, i) => {
    const e = esiti[i]!;
    const test = trova(r, persone);
    const stato: StatoTest | null =
      e.esito !== "presente" ? null
        : !test ? "mancante"
          : superaTest(test.score, test.domande) ? "superato"
            : (recupero[r.key] ?? "da_interrogare");
    return { key: r.key, nome: `${i + 1}. ${r.nome}`, stato, voto: test ? `${test.score}/${test.domande}` : "", mai: !e.frequentate, esito: e.esito };
  });
  const motivo = (v: (typeof voci)[number]) =>
    v.mai ? "" : v.esito !== "presente" ? "frequenza"
      : v.stato === "mancante" ? "test non registrato"
        : v.stato === "bocciato" || v.stato === "da_interrogare" ? "test non superato" : "";
  return {
    voci,
    superati: voci.filter((v) => v.stato === "superato" || v.stato === "promosso").length,
    nonInRegola: voci.flatMap((v) => (motivo(v) ? [`${v.nome} (${motivo(v)})`] : [])),
    mancanti: voci.filter((v) => v.stato === "mancante").map((v) => v.nome),
    daInterrogare: voci.filter((v) => v.stato === "da_interrogare").map((v) => v.nome),
  };
}
