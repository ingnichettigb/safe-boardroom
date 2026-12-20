import { describe, expect, it } from "vitest";
import { CORSI, MAX_ALUNNI, impostaTrattato, nFogli, statoIniziale } from "@/features/registro/corsi";

const base = { classe: " 4C LI ", codice: "AB12CD", data: "20/01/2027" };

describe("corsi", () => {
  it("base: 4 ore, 1 foglio, 7 argomenti; specifico: 8 ore, 2 fogli, 40 argomenti", () => {
    expect(nFogli("base")).toBe(1);
    expect(nFogli("specifico")).toBe(2);
    expect(CORSI.base.argomenti).toHaveLength(7);
    expect(CORSI.specifico.argomenti).toHaveLength(40);
  });
  it("precompila: argomenti trattati, un blocco per ora, nomi in maiuscolo, max 35 alunni", () => {
    const nomi = Array.from({ length: 40 }, (_, i) => `rossi ${i}`);
    const s = statoIniziale({ ...base, kind: "specifico", nomi });
    expect(s.classe).toBe("4C LI");
    expect(s.blocchi).toHaveLength(8);
    expect(s.blocchi[0]?.dalle).toBe("14,00");
    expect(s.argomenti.every((a) => a.trattato)).toBe(true);
    expect(s.righe).toHaveLength(MAX_ALUNNI);
    expect(s.righe[0]?.nome).toBe("ROSSI 0");
    expect(statoIniziale({ ...base, kind: "base", nomi: [] }).blocchi).toHaveLength(4);
  });
  it("un argomento non trattato sparisce dalle spunte di tutte le ore", () => {
    const b = [{ data: "", dalle: "", alle: "", lezioni: [], argomenti: [1, 2, 3], test: false }];
    expect(impostaTrattato(b, 2, false)[0]?.argomenti).toEqual([1, 3]);
    expect(impostaTrattato(b, 2, true)[0]?.argomenti).toEqual([1, 2, 3]);
  });
});
