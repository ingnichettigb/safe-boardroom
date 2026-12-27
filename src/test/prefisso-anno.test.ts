import { describe, expect, it } from "vitest";
import { prefissoAnno } from "@/features/alunni/anagrafica";

describe("prefisso dell'anno scolastico", () => {
  it("usa l'anno salvato", () => expect(prefissoAnno("2026/2027")).toBe("26-27_"));
  it("senza anno: cambia il 1° settembre", () => {
    expect(prefissoAnno(null, "2027-08-31T12:00:00Z")).toBe("26-27_");
    expect(prefissoAnno(null, "2027-09-01T12:00:00Z")).toBe("27-28_");
  });
});
