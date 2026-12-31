/* ==========================================================================
 * Titolo:         data-corso.test.ts
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/test/data-corso.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Prove sulla priorità tra data effettiva confermata,
 *                 data prevista, data delle presenze e data di creazione.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import { dataSedutaDocumento, periodoCorso } from "@/features/date-previste/effettive/dataCorso";
import type { Session } from "@/lib/safeboard";

const sessione = (heldDate: string | null = null) =>
  ({
    id: "s1",
    code: "26-27_TEST",
    title: null,
    class_name: "3B LIC",
    course_code: "26_FGLB04_S11",
    owner_id: "owner",
    locked: false,
    featured_post_id: null,
    created_at: "2026-12-27T10:11:00.000Z",
    held_date: heldDate,
  }) as Session;

describe("dataSedutaDocumento", () => {
  it("usa la data effettiva confermata quando presente", () => {
    expect(dataSedutaDocumento(sessione("2026-12-19"), "2026-12-20", ["2026-12-27T10:12:00.000Z"])).toBe("19/12/2026");
  });

  it("mantiene la data prevista anche se le presenze sono state caricate in un altro giorno", () => {
    expect(dataSedutaDocumento(sessione(null), "2026-12-19", ["2026-12-27T10:12:00.000Z"])).toBe("19/12/2026");
  });

  it("usa la data delle presenze quando non esistono data confermata né data prevista", () => {
    expect(dataSedutaDocumento(sessione(null), undefined, ["2026-12-22T09:00:00.000Z"])).toBe("22/12/2026");
  });

  it("usa la data di creazione quando non esistono altre date", () => {
    expect(dataSedutaDocumento(sessione(null), undefined, [])).toBe("27/12/2026");
  });
});

describe("periodoCorso", () => {
  it("restituisce una data singola quando coincide con l'unica seduta", () => {
    expect(periodoCorso(["19/12/2026"], ["2026-12-19"])).toBe("19/12/2026");
  });

  it("restituisce l'intervallo ordinato per più sedute", () => {
    expect(periodoCorso(["22/12/2026"], ["2026-12-22", "2026-12-29"])).toBe("22/12/2026 – 29/12/2026");
  });
});
