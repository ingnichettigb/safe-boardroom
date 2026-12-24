/* ==========================================================================
 * Titolo:         fascicolo.test.ts
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/test/fascicolo.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nuovo: prove del PDF unico Registro + Verbali.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import { conteggiVerbali, nomeFileFascicolo } from "@/features/registro/verbali";

describe("PDF unico", () => {
  it("conta iscritti, assenti e superati dagli esiti del Registro", () => {
    const esiti = ["presente", "presente", "assente", "parziale"].map((esito) => ({ esito }));
    expect(conteggiVerbali(esiti)).toEqual({ iscritti: "4", assenti: "1", superati: "2" });
  });
  it("propone il nome del file", () => {
    expect(nomeFileFascicolo({ codiceCorso: "26_FGLB04_S13", classe: "3C LI" })).toBe("26_FGLB04_S13_3C-LI_registro-verbali");
  });
});
