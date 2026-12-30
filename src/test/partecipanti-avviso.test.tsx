/* ==========================================================================
 * Titolo:         partecipanti-avviso.test.tsx
 * Revisione:      01
 * Data revisione: 30/12/2026
 * Percorso:       src/test/partecipanti-avviso.test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Verifica conteggio sul pulsante e avviso prima di
 *                 aggiungere partecipanti (vuoto, classe unica, misto).
 * ========================================================================== */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Partecipanti } from "@/features/partecipanti/dialogo/Partecipanti";
import type { Partecipante } from "@/features/partecipanti/dati/db";

const mocks = vi.hoisted(() => ({
  iscritti: [] as Partecipante[],
}));

vi.mock("@/features/partecipanti/dati/db", () => ({
  leggiPartecipanti: async () => mocks.iscritti,
  aggiungiPartecipanti: async () => undefined,
  togliPartecipante: async () => undefined,
}));

vi.mock("@/features/alunni/lettura/leggiTutti", () => ({
  leggiTutti: async () => [],
}));

vi.mock("@/features/partecipanti/incolla/IncollaExcel", () => ({
  IncollaExcel: () => null,
}));

const riga = (cognome: string, nome: string, classe: string, cf: string): Partecipante => ({
  session_id: "s1",
  student_id: null,
  last_name: cognome,
  first_name: nome,
  class_name: classe,
  fiscal_code: cf,
});

const monta = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Partecipanti sessionId="s1" anno="2026-2027" />
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  mocks.iscritti = [];
});
afterEach(cleanup);

describe("Avviso del pulsante Partecipanti", () => {
  it("senza iscritti mostra solo Partecipanti e apre subito la finestra", async () => {
    monta();
    const pulsante = await screen.findByRole("button", { name: "Partecipanti" });
    fireEvent.click(pulsante);
    expect(await screen.findByText("Partecipanti previsti: 0")).toBeTruthy();
    expect(screen.queryByText("Iscritti già presenti")).toBeNull();
  });

  it("con classe omogenea mostra il conteggio, avvisa con la classe e apre solo dopo Sì, aggiungi", async () => {
    mocks.iscritti = [
      riga("ROSSI", "MARIO", "4C LIC", "CF1"),
      riga("BIANCHI", "LUCA", "4C LIC", "CF2"),
    ];
    monta();
    const pulsante = await screen.findByRole("button", { name: "Partecipanti (2)" });
    fireEvent.click(pulsante);

    expect(await screen.findByText("Iscritti già presenti")).toBeTruthy();
    expect(screen.getByText(/Ci sono già 2 iscritti della classe 4C LIC/)).toBeTruthy();
    expect(screen.queryByText("ROSSI MARIO")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Annulla" }));
    await waitFor(() => expect(screen.queryByText("Iscritti già presenti")).toBeNull());
    expect(screen.queryByText("Partecipanti previsti: 2")).toBeNull();

    fireEvent.click(pulsante);
    fireEvent.click(await screen.findByRole("button", { name: "Sì, aggiungi" }));
    expect(await screen.findByText("Partecipanti previsti: 2")).toBeTruthy();
  });

  it("con classi diverse mostra il conteggio e l'elenco dei nomi già iscritti", async () => {
    mocks.iscritti = [
      riga("ROSSI", "MARIO", "4C LIC", "CF1"),
      riga("VERDI", "ANNA", "3A LIC", "CF2"),
    ];
    monta();
    const pulsante = await screen.findByRole("button", { name: "Partecipanti (2)" });
    fireEvent.click(pulsante);

    expect(await screen.findByText("Iscritti già presenti")).toBeTruthy();
    expect(screen.getByText(/Ci sono già 2 iscritti di classi diverse/)).toBeTruthy();
    expect(screen.getByText("ROSSI MARIO")).toBeTruthy();
    expect(screen.getByText("VERDI ANNA")).toBeTruthy();
  });
});
