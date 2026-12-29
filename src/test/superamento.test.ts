/* ==========================================================================
 * Titolo:         superamento.test.ts
 * Revisione:      01
 * Data revisione: 29/12/2026
 * Percorso:       src/test/superamento.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Prima emissione: soglia del 70% e persone non in regola.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import type { RigaReg } from "@/features/registro/ordine";
import { riepilogoTest, superaTest } from "@/features/registro/superamento";

const riga = (key: string, nome: string): RigaReg => ({ key, nome, classe: null, iscritto: true, giorno: 0 });
const presente = { esito: "presente" as const, frequentate: 4 };
const persona = (cf: string, score: number) => ({ cf, nomi: [], score, domande: 30 });

describe("superamento del test", () => {
  it("passa con 21 su 30, non con 20", () => {
    expect(superaTest(21, 30)).toBe(true);
    expect(superaTest(20, 30)).toBe(false);
  });
  it("elenca bocciati e test mancanti, non chi non è mai venuto", () => {
    const righe = [riga("A", "UNO"), riga("B", "DUE"), riga("C", "TRE"), riga("D", "QUATTRO")];
    const r = riepilogoTest(righe, [presente, presente, presente, { esito: "assente", frequentate: 0 }], [persona("A", 25), persona("B", 18)]);
    expect(r.superati).toBe(1);
    expect(r.nonInRegola).toEqual(["2. DUE (test non superato)", "3. TRE (test non registrato)"]);
    expect(riepilogoTest(righe, [presente, presente, presente, presente], [persona("B", 18)], { B: "promosso" }).superati).toBe(1);
  });
});
