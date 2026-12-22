/**
 * File:        gradimento.test.ts
 * Percorso:    src/test/gradimento.test.ts
 * Ultima mod.: 22/12/2026
 * Scopo:       Regole del gradimento: cosa manca, medie, messaggi d'errore.
 */
import { describe, expect, it } from "vitest";
import { DOMANDE, mancanze, messaggioInvio, riepilogo } from "@/features/gradimento/domande";

const quattro = () => DOMANDE.map(() => 4 as number | null);

describe("gradimento", () => {
  it("dice cosa manca", () => {
    const voti = quattro();
    voti[2] = null;
    voti[6] = 2;
    expect(mancanze(voti, { 7: "  " }, null).map((m) => m.messaggio)).toEqual([
      "Manca il voto alla domanda 3",
      "Manca la motivazione alla domanda 7",
      "Manca la risposta all'ultima domanda",
    ]);
    expect(mancanze(quattro(), {}, "nessuna")).toEqual([]);
  });
  it("calcola medie e domanda finale", () => {
    const r = riepilogo([
      { id: "b", answers: DOMANDE.map(() => 4), reasons: {}, questions_answer: "si" },
      { id: "a", answers: DOMANDE.map(() => 2), reasons: { 1: "lento" }, questions_answer: "no" },
    ]);
    expect(r.mediaGenerale).toBe(3);
    expect(r.domande[0]?.motivi).toEqual(["lento"]);
    expect(r.finale.map((f) => f.totale)).toEqual([1, 1, 0]);
  });
  it("traduce gli errori del database", () => {
    expect(messaggioInvio("MISSING_REASON:7")).toBe("Manca la motivazione alla domanda 7");
  });
});
