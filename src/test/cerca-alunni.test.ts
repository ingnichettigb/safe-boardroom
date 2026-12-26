/* File: src/test/cerca-alunni.test.ts | Progetto: SafeBoard | Data: 26/12/2026 | Scopo: ricerca di nomi simili */
import { describe, expect, it } from "vitest";
import { cercaSimili } from "@/features/alunni/cerca";

const p = (
  last_name: string,
  first_name: string,
  fiscal_code = last_name + first_name,
  school_year = "2026/2027",
) => ({ last_name, first_name, fiscal_code, school_year });
const tutti = [
  p("MATRISCIANO", "GABRIELE"),
  p("MATRISCIANO", "GIULIA"),
  p("DE LUCA", "ANNA MARIA"),
  p("ROSSI", "MARIO"),
];
const nomi = (c: string, n: string) =>
  cercaSimili(tutti, c, n, "2026/2027").map((x) => `${x.last_name} ${x.first_name}`);

describe("ricerca per nome simile", () => {
  it.each([
    ["MATRISCIANO", "GABRIELE"],
    ["Matriciano", "Gabriele"],
    ["Gabriele", "Matrisciano"],
    ["matrisciano", "gabriel"],
    ["Matrisciano Gabriele", ""],
  ])("trova %s %s", (c, n) => expect(nomi(c, n)).toEqual(["MATRISCIANO GABRIELE"]));
  it("solo il cognome: tutti quelli che lo portano", () =>
    expect(nomi("Matrisciano", "")).toHaveLength(2));
  it("accenti, spazi e secondo nome", () => {
    expect(nomi("Deluca", "Annamaria")).toEqual(["DE LUCA ANNA MARIA"]);
    expect(nomi("De Luca", "Anna")).toEqual(["DE LUCA ANNA MARIA"]);
    expect(nomi("Rossi", "Mario Giuseppe")).toEqual(["ROSSI MARIO"]);
  });
  it("nessuno, o troppo poco scritto", () => {
    expect(nomi("Bianchi", "Luca")).toEqual([]);
    expect(nomi("Ro", "")).toEqual([]);
  });
  it("una scheda per persona, quella dell'anno in corso", () => {
    const due = [p("ROSSI", "MARIO", "CF", "2027/2028"), p("ROSSI", "MARIO", "CF")];
    expect(cercaSimili(due, "rossi", "mario", "2026/2027")).toEqual([due[1]]);
  });
});
