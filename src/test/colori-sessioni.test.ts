/* File: colori-sessioni.test.ts | Percorso: src/test/colori-sessioni.test.ts | Ultima modifica: 28/12/2026 */
import { describe, expect, it } from "vitest";
import { statoSeduta } from "@/features/sessioni/colori";

const oggi = "28/12/2026";
describe("stato di una seduta", () => {
  it("è in corso fino a fine giornata, poi svolta", () => {
    expect(statoSeduta("", oggi, oggi, oggi)).toBe("da_fare");
    expect(statoSeduta("", "27/12/2026", "", oggi)).toBe("svolta");
    expect(statoSeduta(oggi, "", "", oggi)).toBe("svolta");
  });
  it("con data passata e non confermata lo segnala", () => {
    expect(statoSeduta("", "", "01/12/2026", oggi)).toBe("da_confermare");
    expect(statoSeduta("", "02/12/2026", "01/12/2026", oggi)).toBe("da_confermare");
    expect(statoSeduta("", "", "21/01/2027", oggi)).toBe("da_fare");
  });
});
