import { describe, expect, it } from "vitest";
import { nFogli, primaDellUltimaSeduta, statoIniziale } from "@/features/registro/corsi";
import { unisciPresenze } from "@/features/registro/sedute";

describe("corso Preposti", () => {
  it("12 ore, 21 argomenti, tre fogli, tre date e tre elenchi assenti", () => {
    const d = statoIniziale({ kind: "preposti", classe: "doc", codice: "X", data: "", nomi: ["A B"], nSedute: 3, dateSedute: ["1", "2", "3"] });
    expect([d.blocchi.length, d.argomenti.length, nFogli("preposti"), d.assenti.length]).toEqual([12, 21, 3, 3]);
    expect([d.blocchi[0]?.data, d.blocchi[4]?.data, d.blocchi[8]?.data]).toEqual(["1", "2", "3"]);
  });
  it("asterisco a chi manca ad almeno una delle tre sedute", () => {
    const u = unisciPresenze([["A B", "C D"], ["A B"], ["A B", "C D"]], [], false);
    expect(u.asterischi).toEqual(["C D"]);
    expect(u.assenti).toEqual([[], ["C D"], []]);
  });
  it("gradimento e test si aprono nella terza seduta", () => {
    expect(primaDellUltimaSeduta({ course_kind: "preposti", sitting: 2 })).toBe(true);
    expect(primaDellUltimaSeduta({ course_kind: "preposti", sitting: 3 })).toBe(false);
  });
});
