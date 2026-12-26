/* ==========================================================================
 * Titolo:         argomenti.test.ts
 * Revisione:      01
 * Data revisione: 26/12/2026
 * Percorso:       src/test/argomenti.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nuovo: prove degli argomenti memorizzati.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import { adeguaBlocchi, applicaTesti } from "@/features/registro/argomenti";

const blocco = { data: "", dalle: "", alle: "", lezioni: [], test: false, argomenti: [1, 2, 3, 7] };

describe("argomenti", () => {
  it("le spunte salvate prima di «pericolo» restano sugli stessi argomenti, una volta sola", () => {
    expect(adeguaBlocchi("base", [blocco], undefined)[0]!.argomenti).toEqual([1, 2, 4, 8]);
    expect(adeguaBlocchi("base", [blocco], 2)[0]!.argomenti).toEqual([1, 2, 3, 7]);
    expect(adeguaBlocchi("specifico", [blocco], undefined)[0]!.argomenti).toEqual([1, 2, 3, 7]);
  });
  it("il testo del corso prevale su quello memorizzato per tutti", () => {
    const a = [{ n: 2, testo: "danno,", trattato: false }];
    expect(applicaTesti("base", a, { "danno,": "per tutti" })[0]!.testo).toBe("per tutti");
    expect(applicaTesti("base", a, { "danno,": "per tutti" }, { "danno,": "solo questo" })[0]!.testo).toBe("solo questo");
  });
});
