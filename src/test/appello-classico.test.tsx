/* ==========================================================================
 * Titolo:         appello-classico.test.tsx
 * Revisione:      02
 * Data revisione: 27/12/2026
 * Percorso:       src/test/appello-classico.test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Prova aggiornata per l'icona delle note sui banchi.
 * ========================================================================== */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppelloClassico } from "@/features/presenze/appello/AppelloClassico";
import { notaConOra, vociAppello } from "@/features/presenze/appello/elenco";
import type { Occupant } from "@/features/presenze/aula";

const p = (last_name: string, absent = false) => ({
  fiscal_code: last_name,
  last_name,
  first_name: "Ada",
  class_name: "3A",
  absent,
});
const banco = (nome: string, seat_id: string, state = "presente") =>
  ({
    id: seat_id,
    seat_id,
    student_name: nome,
    student_class: "3A",
    note: "",
    created_at: "2026-12-26T08:00:00Z",
    state,
  }) as Occupant;

describe("chiamata classica", () => {
  it("ordina, assegna gli stati e separa gli aggiunti", () => {
    const r = vociAppello(
      [p("VERDI", true), p("ROSSI"), p("BIANCHI")],
      [banco("ROSSI ADA", "S11"), banco("NERI UGO", "S12")],
    );
    expect(r.voci.map((v) => [v.persona.last_name, v.stato])).toEqual([
      ["BIANCHI", "da-chiamare"],
      ["ROSSI", "presente"],
      ["VERDI", "assente"],
    ]);
    expect(r.aggiunti.map((o) => o.student_name)).toEqual(["NERI UGO"]);
  });

  it("clic sul nome e poi sul banco; il chiamato non è più in grassetto", async () => {
    const onPosa = vi.fn(async () => {});
    const nulla = vi.fn();
    render(
      <AppelloClassico
        iscritti={[p("BIANCHI"), p("ROSSI")]}
        occupanti={[banco("ROSSI ADA", "S11")]}
        nascosti={[]}
        aperte={false}
        onAperte={nulla}
        onPosa={onPosa}
        onSposta={async () => {}}
        onStato={nulla}
        onAssenza={async () => {}}
        onApri={nulla}
        onAggiungi={nulla}
        onRiattiva={nulla}
        onChiudi={nulla}
        conNota={(_b, c) => c}
      />,
    );
    const bianchi = screen.getByRole("button", { name: /^BIANCHI Ada/ });
    expect(bianchi.className).toContain("font-bold");
    const rossi = screen.getAllByRole("button", { name: /^ROSSI Ada/ })[0]!;
    expect(rossi.className).toContain("font-normal");
    fireEvent.click(screen.getByRole("button", { name: "Assente" }));
    fireEvent.click(bianchi);
    fireEvent.click(screen.getByRole("button", { name: "Metti qui: Fila 1 · Sinistra 2" }));
    expect(onPosa).toHaveBeenCalledWith(
      "S12",
      expect.objectContaining({ last_name: "BIANCHI" }),
      "assente",
    );
  });

  it("nota con l'ora", () => {
    expect(notaConOra("Partecipa", "Entrato", new Date(2026, 11, 26, 9, 5))).toBe(
      "Partecipa, Entrato alle 09:05",
    );
  });
});
