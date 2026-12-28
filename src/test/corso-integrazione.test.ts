/* File: corso-integrazione.test.ts | Percorso: src/test/ | Data: 28/12/2026
 * Scopo: corso Integrazione per cambio sede o mansione (FAI004). */
import { describe, expect, it } from "vitest";
import { monteOre, nomeFileSingolo, oreCorso } from "@/features/attestati/dati";
import { CORSI, oreSedute, statoIniziale } from "@/features/registro/corsi";
import { TEST } from "@/features/test";

const stato = (kind: "integrazione" | "base") =>
  statoIniziale({ kind, classe: "PERSONALE", codice: "26_FAI004_S1", data: "15/01/2027", nomi: [] });

describe("corso integrazione", () => {
  it("4 ore in una seduta con 12 argomenti", () => {
    expect(CORSI.integrazione).toMatchObject({ ore: 4, sedute: 1 });
    expect(CORSI.integrazione.argomenti).toHaveLength(12);
    expect(oreSedute("integrazione")).toEqual([4]);
    expect(stato("integrazione").blocchi).toHaveLength(4);
  });
  it("titolo su tre righe, gli altri corsi non cambiano", () => {
    expect(stato("integrazione")).toMatchObject({
      titoloCorso: "CORSO DI FORMAZIONE IN MATERIA DI SALUTE E SICUREZZA SUL LAVORO",
      sottotitolo: "INTEGRAZIONE PER CAMBIO SEDE O MANSIONE",
      accordo: "FORMAZIONE SPECIFICA (come da Accordo “Stato-Regioni” del 17/04/2025 con verifica di apprendimento)",
    });
    expect(stato("base").accordo).toBe("(Accordo “Stato-Regioni” del 17/04/2025)");
  });
  it("ore dalla sigla, monte ore e nome file", () => {
    expect(oreCorso("26_FAI004_S1", "integrazione")).toEqual({ ore: 4, daSigla: true });
    expect(monteOre(4)).toBe("04/04");
    const corso = { kind: "integrazione" as const, anno: "2026", classe: "PERSONALE", codice: "26_FAI004_S1" };
    expect(nomeFileSingolo(corso, { nome: "ROSSI ANNA", posizione: 1, totale: 2 })).toContain("Integrazione_Sede_Mansione");
  });
  it("test con le stesse domande dello Specifico", () => {
    expect(TEST.integrazione).toEqual(TEST.specifico);
    expect(TEST.integrazione).not.toBe(TEST.specifico);
  });
});
