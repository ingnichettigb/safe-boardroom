import { describe, expect, it } from "vitest";
import type { Occupant } from "@/features/presenze/aula";
import { sessionDateLabel, sortOccupantsByName } from "@/features/registro/registro";

const occ = (id: string, student_name: string): Occupant => ({ id, seat_id: "C11", student_name, note: "", created_at: "2026-12-20T08:00:00Z" });

describe("registro", () => {
  it("sorts students alphabetically, ignoring case and accents, without mutating the input", () => {
    const input = [occ("1", "Rossi Mario"), occ("2", "bianchi Anna"), occ("3", "Éinaudi Luca")];
    expect(sortOccupantsByName(input).map((o) => o.id)).toEqual(["2", "3", "1"]);
    expect(input.map((o) => o.id)).toEqual(["1", "2", "3"]);
  });
  it("formats the session date as DD/MM/YYYY", () => {
    expect(sessionDateLabel("2026-12-05T12:00:00")).toBe("05/12/2026");
  });
});
