/* ==========================================================================
 * Titolo:         firma-documenti.test.tsx
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/test/firma-documenti.test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          La firma compare nei Verbali; senza firma resta tutto come prima.
 * ========================================================================== */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { pagineVerbali } from "@/features/registro/pagine-verbali";
import { statoInizialeVerbali } from "@/features/registro/verbali";

afterEach(cleanup);

describe("Verbali con la firma del formatore", () => {
  const dati = statoInizialeVerbali({
    kind: "base",
    classe: "3C",
    codiceCorso: "X",
    data: "31/12/2026",
    iscritti: 1,
    presenti: 1,
  });
  const disegna = (firma?: string) =>
    render(
      <>
        {pagineVerbali(dati, () => {}, firma).map((p) => (
          <div key={p.chiave}>{p.corpo}</div>
        ))}
      </>,
    ).container;

  it("la mette nelle pagine 3 e 5", () => {
    expect(
      disegna("data:image/png;base64,iVBORw0KGgo=").querySelectorAll("img[data-firma]"),
    ).toHaveLength(2);
  });
  it("senza firma non aggiunge immagini e lascia il Datore di Lavoro", () => {
    const c = disegna();
    expect(c.querySelectorAll("img[data-firma]")).toHaveLength(0);
    expect(c.textContent).toContain("Datore di Lavoro");
  });
});
