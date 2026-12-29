/* ==========================================================================
 * Titolo:         email-assenti.test.ts
 * Revisione:      02
 * Data revisione: 29/12/2026
 * Percorso:       src/test/email-assenti.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Aggiunto controllo sulla chiusura "Cordialmente," e sulla firma "Ing. Nichetti GB".
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import { bozzaAssenti, emailAssenti } from "@/lib/email-assenti";
import { inviaEmailAssenti } from "@/lib/email-assenti.server";

describe("email assenti", () => {
  it("propone l'elenco in ordine di cognome", () => {
    const n = (last_name: string) => ({ last_name, first_name: "Anna", class_name: "3A" });
    const b = bozzaAssenti({ code: "ABC", title: "Sicurezza", class_name: "3A" }, [n("Verdi"), n("Bianchi")], new Date(2026, 11, 23));
    expect(b.subject).toBe("Assenti 23/12/2026 - Sicurezza - 3A - ABC");
    expect(b.text).toContain("1. Bianchi Anna (3A)\n2. Verdi Anna (3A)");
    expect(b.text.trimEnd().endsWith("Cordialmente,\nIng. Nichetti GB")).toBe(true);
  });
  it("rifiuta un indirizzo non valido e chi non è autenticato", async () => {
    expect(emailAssenti.safeParse({ sessionId: crypto.randomUUID(), to: "x", subject: "a", text: "b" }).success).toBe(false);
    expect((await inviaEmailAssenti(new Request("http://x", { method: "POST" }))).status).toBe(401);
  });
});
