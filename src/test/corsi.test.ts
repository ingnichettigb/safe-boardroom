/* ==========================================================================
 * Titolo:         corsi.test.ts
 * Revisione:      01
 * Data revisione: 26/12/2026
 * Percorso:       src/test/corsi.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Corso base a 8 argomenti.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import { CORSI, MAX_ALUNNI, nFogli, sincronizzaArgomenti, statoIniziale } from "@/features/registro/corsi";

const base = { classe: " 4C LI ", codice: "AB12CD", data: "20/01/2027" };

describe("corsi", () => {
  it("base: 4 ore, 1 foglio, 8 argomenti; specifico: 8 ore, 2 fogli, 40 argomenti", () => {
    expect(nFogli("base")).toBe(1);
    expect(nFogli("specifico")).toBe(2);
    expect(CORSI.base.argomenti).toHaveLength(8);
    expect(CORSI.base.argomenti.slice(1, 3)).toEqual(["danno,", "pericolo,"]);
    expect(CORSI.specifico.argomenti).toHaveLength(40);
  });
  it("precompila: argomenti da spuntare, un blocco per ora senza data né ore, nomi in maiuscolo, max 35 alunni", () => {
    const nomi = Array.from({ length: 40 }, (_, i) => `rossi ${i}`);
    const s = statoIniziale({ ...base, kind: "specifico", nomi });
    expect(s.classe).toBe("4C LI");
    expect(s.blocchi).toHaveLength(8);
    expect(s.blocchi.every((b) => b.data === "" && b.dalle === "" && b.alle === "")).toBe(true);
    expect(s.argomenti.every((a) => !a.trattato)).toBe(true);
    expect(s.righe).toHaveLength(MAX_ALUNNI);
    expect(s.righe[0]?.nome).toBe("ROSSI 0");
    expect(statoIniziale({ ...base, kind: "base", nomi: [] }).blocchi).toHaveLength(4);
  });
  it("un argomento spuntato in almeno un'ora risulta trattato nell'elenco (anche se spuntato due volte)", () => {
    const blocco = (argomenti: number[]) => ({ data: "", dalle: "", alle: "", lezioni: [], argomenti, test: false });
    const arg = [1, 2, 3].map((n) => ({ n, testo: `a${n}`, trattato: false }));
    const r = sincronizzaArgomenti(arg, [blocco([1, 3]), blocco([3])]);
    expect(r.map((a) => a.trattato)).toEqual([true, false, true]);
    expect(sincronizzaArgomenti(r, [blocco([])]).every((a) => !a.trattato)).toBe(true);
  });
});
