/**
 * File:        statistiche-test.test.ts
 * Percorso:    src/test/statistiche-test.test.ts
 * Progetto:    SafeBoard (ingnichettigb/safe-boardroom)
 * Revisione:   01
 * Ultima mod.: 26/12/2026
 * Scopo:       Verifica i calcoli del riepilogo domande.
 */
import { describe, expect, it } from "vitest";
import type { Scheda } from "@/features/test/db";
import { mediaPercentuale, piuErroriPrima, statisticheDomande } from "@/features/test/statistiche";

const d = (testo: string) => ({ testo, opzioni: ["a", "b"] });
const scheda = (answers: number[], correct: boolean[], extra: Partial<Scheda> = {}) =>
  ({ answers, correct, score: correct.filter(Boolean).length, ...extra }) as Scheda;

describe("riepilogo domande", () => {
  it("conta per domanda, errori e risposte vuote", () => {
    const r = statisticheDomande([scheda([1, 0], [true, false]), scheda([2, 2], [false, false])], [d("A"), d("B")], [])!;
    expect(r.map((x) => [x.testo, x.ricevuta, x.esatte, x.errori, x.vuote])).toEqual([
      ["A", 2, 1, 1, 0],
      ["B", 2, 0, 2, 1],
    ]);
    expect(piuErroriPrima(r)[0]!.testo).toBe("B");
  });

  it("con estrazione casuale conta solo chi ha ricevuto la domanda", () => {
    const v = [{ id: 7, questions: [d("A"), d("B"), d("C")], correct: [1, 1, 1] }];
    const r = statisticheDomande(
      [
        scheda([1, 1], [true, true], { version_id: 7, question_ids: [0, 2] }),
        scheda([2, 1], [false, true], { version_id: 7, question_ids: [1, 2] }),
      ],
      [],
      v,
    )!;
    expect(r.map((x) => [x.testo, x.ricevuta, x.esatte])).toEqual([["A", 1, 1], ["B", 1, 0], ["C", 2, 2]]);
  });

  it("non somma domande diverse di versioni diverse", () => {
    const v = [
      { id: 1, questions: [d("A")], correct: [1] },
      { id: 2, questions: [d("Z")], correct: [1] },
      { id: 3, questions: [d("A")], correct: [2] },
    ];
    const s = [1, 2, 3].map((id) => scheda([1], [true], { version_id: id, question_ids: [0] }));
    expect(statisticheDomande(s, [], v)).toHaveLength(3);
  });

  it("senza la versione non dà numeri parziali; media in percentuale", () => {
    expect(statisticheDomande([scheda([1], [true], { version_id: 9, question_ids: [0] })], [], [])).toBeNull();
    expect(mediaPercentuale([scheda([1, 1], [true, true]), scheda([1], [false])])).toBe(50);
    expect(mediaPercentuale([])).toBeNull();
  });
});
