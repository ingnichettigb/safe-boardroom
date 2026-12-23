import { describe, expect, it } from "vitest";
import { nFogli, statoIniziale } from "@/features/registro/corsi";
import { statoInizialeVerbali } from "@/features/registro/verbali";

describe("corso Evacuazione", () => {
  it("ha 2 ore, 11 argomenti, un foglio e monte ore 02/02 nei verbali", () => {
    const d = statoIniziale({ kind: "evacuazione", classe: "doc", codice: "X", data: "19/10/2026", nomi: ["ROSSI MARIA"] });
    expect([d.blocchi.length, d.argomenti.length, nFogli("evacuazione"), d.monteOre]).toEqual([2, 11, 1, ""]);
    const v = statoInizialeVerbali({ kind: "evacuazione", classe: "doc", codiceCorso: "X", data: "19/10/2026", iscritti: 1, presenti: 1 });
    expect(v.monteOre).toBe("02/02");
  });
});
