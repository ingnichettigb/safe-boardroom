import { describe, expect, it } from "vitest";
import { chiaveEmessa, chiaveImmagine, primaDelTest, type Emessi } from "@/features/attestati/emissione";

const consegna = { cf: "X", submitted_at: "2026-12-21T10:00:00Z", score: 1, domande: 1 };

describe("emissione degli attestati", () => {
  it("mai prima del giorno del test", () => {
    expect(primaDelTest("2026-12-20T12:00:00Z", consegna)).toBe(true);
    expect(primaDelTest("2026-12-21T06:00:00Z", consegna)).toBe(false);
    expect(primaDelTest("2026-12-26T12:00:00Z", consegna)).toBe(false);
  });
  it("ritrova l'emesso per codice fiscale o, senza scheda, per nome", () => {
    const e = { ABC: { voce: { nome: "ROSSI ANNA" } } } as unknown as Emessi;
    expect(chiaveEmessa({ nome: "ALTRO", scheda: { fiscal_code: "abc " } as never }, e)).toBe("ABC");
    expect(chiaveEmessa({ nome: "ROSSI ANNA", scheda: null }, e)).toBe("ABC");
    expect(chiaveEmessa({ nome: "ROSSI ANNA", scheda: { fiscal_code: "ZZZ" } as never }, e)).toBeNull();
  });
  it("intestazione predefinita: nessuna copia", () => expect(chiaveImmagine("")).toBe(""));
});
