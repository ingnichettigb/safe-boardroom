import { describe, expect, it } from "vitest";
import { passiPrimaDiEliminare } from "@/lib/blocco-eliminazione";

describe("eliminazione della prima seduta", () => {
  const tutte = [
    { id: "3", code: "CCC", first_session_id: "1", sitting: 3, deleted_at: "2026-12-23" },
    { id: "2", code: "BBB", first_session_id: "1", sitting: 2 },
    { id: "1", code: "AAA", sitting: 1 },
  ];
  it("elenca le sedute da eliminare prima, in ordine", () => {
    const passi = passiPrimaDiEliminare({ id: "1" }, tutte);
    expect(passi[0]).toContain("Seduta 2 (codice BBB): premi \"Cancella sessione\"");
    expect(passi[1]).toContain("Seduta 3 (codice CCC): è nel Cestino");
  });
  it("non blocca le altre sessioni", () => {
    expect(passiPrimaDiEliminare({ id: "2" }, tutte)).toEqual([]);
  });
});
