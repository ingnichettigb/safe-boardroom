/* File: src/test/esito-test.test.ts | Progetto: SafeBoard | Data: 27/12/2026 | Scopo: superato o no in Regia del test */
import { describe, expect, it } from "vitest";
import { nonSuperatiPrima, superato } from "@/features/test/statistiche";

const s = (score: number) => ({ score, correct: Array(30).fill(true) as boolean[] });

describe("esito del test", () => {
  it("supera con il 70%: 21 su 30 sì, 20 no", () => {
    expect([superato(s(21)), superato(s(20))]).toEqual([true, false]);
  });
  it("mette in cima chi non ha superato senza cambiare l'ordine nei gruppi", () => {
    expect(nonSuperatiPrima([s(30), s(10), s(25), s(5)]).map((x) => x.score)).toEqual([10, 5, 30, 25]);
  });
});
