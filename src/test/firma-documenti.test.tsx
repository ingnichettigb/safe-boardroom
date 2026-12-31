/* ==========================================================================
 * Titolo:         firma-documenti.test.tsx
 * Revisione:      02
 * Data revisione: 31/12/2026
 * Percorso:       src/test/firma-documenti.test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Firma nei Verbali e nelle ore del Registro con argomenti spuntati.
 * ========================================================================== */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { pagineVerbali } from "@/features/registro/pagine-verbali";
import { statoInizialeVerbali } from "@/features/registro/verbali";
import { statoIniziale } from "@/features/registro/corsi";
import { PaginaOre } from "@/features/registro/PaginaRegistro";

afterEach(cleanup);

describe("Firma nelle ore del Registro", () => {
  const prepara = () => {
    const dati = statoIniziale({ kind: "base", classe: "3C", codice: "X", data: "", nomi: [] });
    dati.blocchi = dati.blocchi.map((b, i) => ({ ...b, argomenti: i === 0 || i === 2 ? [1] : [], test: i === 1 }));
    return dati;
  };
  it("firma ogni ora con argomenti spuntati, anche senza data; non basta la spunta TEST", () => {
    const { container, rerender } = render(<PaginaOre dati={prepara()} parte={0} set={() => {}} setBlocco={() => {}} firmaDocenteImg="data:image/png;base64,iVBORw0KGgo=" />);
    expect(container.querySelectorAll("img[data-firma]")).toHaveLength(2);
    const dati = prepara();
    dati.blocchi = dati.blocchi.map((b) => ({ ...b, argomenti: [] }));
    rerender(<PaginaOre dati={dati} parte={0} set={() => {}} setBlocco={() => {}} firmaDocenteImg="data:image/png;base64,iVBORw0KGgo=" />);
    expect(container.querySelectorAll("img[data-firma]")).toHaveLength(0);
  });
  it("senza firma salvata mantiene le diciture docente e Tutor senza immagini", () => {
    const { container } = render(<PaginaOre dati={prepara()} parte={0} set={() => {}} setBlocco={() => {}} />);
    expect(container.querySelectorAll("img[data-firma]")).toHaveLength(0);
    expect(container.textContent).toContain("Firme: (docente)");
    expect(container.textContent).toContain("(Tutor)");
  });
});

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
