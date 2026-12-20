import { describe, expect, it } from "vitest";
import type { Occupant } from "@/features/presenze/aula";
import {
  REGISTRO_PRINT_A4_CSS,
  codiceRegistro,
  sessionDateLabel,
  sortOccupantsByName,
} from "@/features/registro/registro";
import { statoIniziale } from "@/features/registro/corsi";

const occ = (id: string, student_name: string): Occupant => ({
  id,
  seat_id: "C11",
  student_name,
  note: "",
  created_at: "2026-12-20T08:00:00Z",
});

describe("registro", () => {
  it("sorts students alphabetically, ignoring case and accents, without mutating the input", () => {
    const input = [occ("1", "Rossi Mario"), occ("2", "bianchi Anna"), occ("3", "Éinaudi Luca")];
    expect(sortOccupantsByName(input).map((o) => o.id)).toEqual(["2", "3", "1"]);
    expect(input.map((o) => o.id)).toEqual(["1", "2", "3"]);
  });
  it("formats the session date as DD/MM/YYYY", () => {
    expect(sessionDateLabel("2026-12-05T12:00:00")).toBe("05/12/2026");
  });
  it("prints the registro as single A4 portrait pages", () => {
    expect(REGISTRO_PRINT_A4_CSS).toContain("size: A4 portrait");
    expect(REGISTRO_PRINT_A4_CSS).not.toContain("A3");
  });
  it("fills the registro rows with the class names in alphabetical order by surname", () => {
    const nomi = sortOccupantsByName([
      occ("1", "Verdi Paolo"),
      occ("2", "Bianchi Anna"),
      occ("3", "Neri Carla"),
    ]).map((o) => o.student_name);
    const dati = statoIniziale({
      kind: "base",
      classe: "4C LI",
      codice: "ABC123",
      data: "20/12/2026",
      nomi,
    });
    expect(dati.righe.map((r) => r.nome)).toEqual(["BIANCHI ANNA", "NERI CARLA", "VERDI PAOLO"]);
  });
  it("joins the session code and the course code with #", () => {
    expect(codiceRegistro("XCPQ68", " 25-014 ")).toBe("XCPQ68#25-014");
  });
});
