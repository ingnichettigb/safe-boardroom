import { describe, expect, it } from "vitest";
import { controllaCf } from "@/features/test/identita/cf";

describe("codice fiscale", () => {
  it("accetta un codice coerente e segnala cognome e nome invertiti", () => {
    expect(controllaCf("RSSMRA80A01H501U", "Rossi", "Mario", "1980-01-01")).toEqual([]);
    expect(controllaCf("RSSMRA80A01H501U", "Mario", "Rossi", "1980-01-01")).toContain("cognome e nome sembrano invertiti");
    expect(controllaCf("RSSMRA80A01H501U", "Rossi", "Mario", "1981-01-01")).toContain("il codice fiscale non corrisponde alla data di nascita");
  });
});
