/**
 * File:        registro.test.ts
 * Percorso:    src/test/registro.test.ts
 * Ultima mod.: 23/12/2026
 * Scopo:       Test automatici delle regole e della pagina ore del modulo Registro (compreso il riquadro degli argomenti).
 */
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Occupant } from "@/features/presenze/aula";
import {
  REGISTRO_PRINT_A4_CSS,
  codiceRegistro,
  sessionDateLabel,
  sortOccupantsByName,
} from "@/features/registro/registro";
import { statoIniziale } from "@/features/registro/corsi";
import { PaginaOre } from "@/features/registro/PaginaRegistro";

const occ = (id: string, student_name: string): Occupant => ({
  id,
  seat_id: "C11",
  student_name,
  note: "",
  created_at: "2026-12-20T08:00:00Z",
});

describe("registro", () => {
  it("sorts students alphabetically, ignoring case and accents, without mutating the input", () => {
    const input = [occ("1", "Rossi Mario"), occ("2", "bianchi Anna"), occ("3", "Éinaudi Luca")];
    expect(sortOccupantsByName(input).map((o) => o.id)).toEqual(["2", "3", "1"]);
    expect(input.map((o) => o.id)).toEqual(["1", "2", "3"]);
  });
  it("formats the session date as DD/MM/YYYY", () => {
    expect(sessionDateLabel("2026-12-05T12:00:00")).toBe("05/12/2026");
  });
  it("prints the registro as single A4 portrait pages", () => {
    expect(REGISTRO_PRINT_A4_CSS).toContain("size: A4 portrait");
    expect(REGISTRO_PRINT_A4_CSS).not.toContain("A3");
  });
  it("fills the registro rows with the class names in alphabetical order by surname", () => {
    const nomi = sortOccupantsByName([
      occ("1", "Verdi Paolo"),
      occ("2", "Bianchi Anna"),
      occ("3", "Neri Carla"),
    ]).map((o) => o.student_name);
    const dati = statoIniziale({
      kind: "base",
      classe: "4C LI",
      codice: "ABC123",
      data: "20/12/2026",
      nomi,
    });
    expect(dati.righe.map((r) => r.nome)).toEqual(["BIANCHI ANNA", "NERI CARLA", "VERDI PAOLO"]);
  });
  it("joins the session code and the course code with #", () => {
    expect(codiceRegistro("XCPQ68", " 25-014 ")).toBe("XCPQ68#25-014");
  });
  it("shows the topic tooltip and highlights it when already selected in any hour", async () => {
    const user = userEvent.setup();
    const dati = statoIniziale({
      kind: "base",
      classe: "4C LI",
      codice: "ABC123",
      data: "20/12/2026",
      nomi: [],
    });
    const b0 = dati.blocchi[0];
    if (!b0) throw new Error("Blocco 0 mancante");
    dati.blocchi[0] = { ...b0, argomenti: [2] };

    render(
      <PaginaOre
        dati={dati}
        parte={0}
        set={() => {}}
        setBlocco={() => {}}
      />,
    );

    const primo = screen.getAllByText("1;")[0];
    const secondo = screen.getAllByText("2;")[0];
    if (!primo || !secondo) throw new Error("Spunte argomenti mancanti");

    await user.hover(primo);
    const tipNonSel = await screen.findByRole("tooltip");
    expect(tipNonSel.textContent).toContain("concetti di rischio");
    expect(tipNonSel.textContent).not.toContain("Già selezionato");

    await user.unhover(primo);
    await user.hover(secondo);
    const tipSel = await screen.findByRole("tooltip");
    expect(tipSel.textContent).toContain("danno");
    expect(tipSel.textContent).toContain("Già selezionato");
  });
});
