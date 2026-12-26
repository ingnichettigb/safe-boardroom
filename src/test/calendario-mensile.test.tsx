/* ==========================================================================
 * Titolo:         calendario-mensile.test.tsx
 * Revisione:      01
 * Data revisione: 26/12/2026
 * Percorso:       src/test/calendario-mensile.test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Fascia oraria, caselle a due righe e stampa del mese.
 * ========================================================================== */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fasciaOraria, type Incontro } from "@/features/agenda/agenda";
import { CalendarioMensile } from "@/features/agenda/CalendarioMensile";
import { StampaMese } from "@/features/agenda/StampaMese";

const incontro = (n: number) =>
  ({
    chiave: String(n),
    data: "2027-05-10",
    dalle: "14:00",
    alle: "17:00",
    seduta: 1,
    stato: "creata",
    aula: "",
    riferimento: { class_name: `${n}A`, course_code: "FAL006", course_kind: "base" },
  }) as unknown as Incontro;
const quattro = [1, 2, 3, 4].map(incontro);

describe("calendario mensile", () => {
  it("fascia completa, solo inizio, vuota", () => {
    expect(fasciaOraria({ dalle: "14:00", alle: "17:00" })).toBe("14:00–17:00");
    expect(fasciaOraria({ dalle: "14:00", alle: "" })).toBe("14:00");
    expect(fasciaOraria({ dalle: "", alle: "17:00" })).toBe("");
  });

  it("mostra nome sopra e orario sotto, tre incontri e poi +N", () => {
    render(
      <CalendarioMensile
        mese="2027-05"
        incontri={quattro}
        oggi="2027-05-01"
        scelto="2027-05-10"
        onMese={() => {}}
        onScelto={() => {}}
      />,
    );
    const casella = screen.getByRole("button", { name: /4 incontri/ });
    const nome = within(casella).getByText("1A · FAL006");
    expect(nome.nextElementSibling).toHaveTextContent("14:00–17:00");
    expect(within(casella).getByText("+1")).toBeInTheDocument();
    expect(within(casella).queryByText("4A · FAL006")).toBeNull();
  });

  it("stampa: giorni della settimana, +N e quarto incontro solo nell'elenco", () => {
    const { container } = render(<StampaMese mese="2027-05" incontri={quattro} />);
    const tabella = container.querySelector("table")!;
    expect([...tabella.querySelectorAll("th")].map((x) => x.textContent)).toContain("Dom");
    expect(tabella.textContent).toContain("+1");
    expect(tabella.textContent).not.toContain("4A · FAL006");
    expect(container.textContent).toContain("4A · FAL006");
  });
});
