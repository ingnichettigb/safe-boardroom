/* ==========================================================================
 * Titolo:         fascicolo.test.ts
 * Revisione:      02
 * Data revisione: 31/12/2026
 * Percorso:       src/test/fascicolo.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Nomi PDF per tutte le combinazioni delle quattro spunte, con e senza Verbali.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import { conteggiVerbali, nomeFileFascicolo, nomeFileRegistro } from "@/features/registro/verbali";

describe("PDF unico", () => {
  it("conta iscritti, assenti e superati dagli esiti del Registro", () => {
    const esiti = ["presente", "presente", "assente", "parziale"].map((esito) => ({ esito }));
    expect(conteggiVerbali(esiti)).toEqual({ iscritti: "4", assenti: "1", superati: "2" });
  });
  it("propone il nome del file", () => {
    expect(nomeFileFascicolo({ codiceCorso: "26_FGLB04_S13", classe: "3C LI" })).toBe("26_FGLB04_S13_3C-LI_REGISTRO-VERBALI");
  });
});

describe("nome PDF secondo le quattro spunte", () => {
  const dati = { prefisso: "26-27_", codiceCorso: "26_FGLB04_S13", classe: "3C LI" };
  for (let mask = 0; mask < 16; mask++) {
    const spunte: [boolean, boolean, boolean, boolean] = [!!(mask & 1), !!(mask & 2), !!(mask & 4), !!(mask & 8)];
    const n = spunte.filter(Boolean).length;
    it(`combinazione ${mask}: ${n} spunte senza Verbali`, () => {
      const suffisso = n === 0 ? "REGISTRO" : n === 4 ? "FASCICOLO" : "REGISTRO-VERBALI";
      expect(nomeFileRegistro(dati, spunte)).toBe(`26-27_26_FGLB04_S13_3C-LI_${suffisso}`);
    });
    it(`combinazione ${mask}: ${n} spunte con Verbali`, () => {
      const suffisso = n === 4 ? "FASCICOLO" : "REGISTRO-VERBALI";
      expect(nomeFileRegistro(dati, spunte, true)).toBe(`26-27_26_FGLB04_S13_3C-LI_${suffisso}`);
    });
  }
});
