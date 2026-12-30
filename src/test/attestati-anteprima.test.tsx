/* ==========================================================================
 * Titolo:         attestati-anteprima.test.tsx
 * Revisione:      01
 * Data revisione: 30/12/2026
 * Percorso:       src/test/attestati-anteprima.test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Verifica l'anteprima scorrevole degli attestati (pulsante
 *                 su ogni riga, pulsante in fondo, Precedente/Successivo,
 *                 anteprima anche senza test consegnato) senza salvare né
 *                 contare stampe.
 * ========================================================================== */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FinestraAttestati } from "@/features/attestati/FinestraAttestati";
import type { SchedaAttestato } from "@/features/attestati/dati";
import type { Emessi } from "@/features/attestati/emissione";
import { statoIniziale } from "@/features/registro/corsi";

const consegneBase = [
  {
    session_id: "s1",
    fiscal_code: "RSSMRA08A01D150A",
    last_name: "ROSSI",
    first_name: "MARIO",
    class_name: "3A LIC",
    submitted_at: "2026-12-01T10:00:00.000Z",
    correct_count: 28,
    total_count: 30,
  },
  {
    session_id: "s1",
    fiscal_code: "BNCLCU08B02D150B",
    last_name: "BIANCHI",
    first_name: "LUCA",
    class_name: "3A LIC",
    submitted_at: "2026-12-01T10:00:00.000Z",
    correct_count: 29,
    total_count: 30,
  },
];

let consegneCorrenti = consegneBase;

vi.mock("@/features/attestati/use-attestati", () => ({
  useAttestati: () => ({
    data: { consegne: consegneCorrenti, nonCollegate: [] },
    isError: false,
  }),
}));

vi.mock("@/features/attestati/PaginaAttestato", () => ({
  ATTESTATO_CSS: "",
  PaginaAttestato: ({ voce, corso }: { voce: { nome: string }; corso: { emessoIl: string } }) => (
    <div data-testid="anteprima-foglio">
      <span>{voce.nome}</span>
      <span>{corso.emessoIl}</span>
    </div>
  ),
}));

beforeEach(() => {
  consegneCorrenti = consegneBase;
});
afterEach(cleanup);

const anagrafica: SchedaAttestato[] = [
  {
    fiscal_code: "RSSMRA08A01D150A",
    last_name: "ROSSI",
    first_name: "MARIO",
    class_name: "3A LIC",
    birth_place: "CREMONA",
    birth_date: "2008-01-01",
    gender: "M",
  },
  {
    fiscal_code: "BNCLCU08B02D150B",
    last_name: "BIANCHI",
    first_name: "LUCA",
    class_name: "3A LIC",
    birth_place: "CREMONA",
    birth_date: "2008-02-02",
    gender: "M",
  },
];

const monta = (onSalva = vi.fn().mockResolvedValue(true), emessi: Emessi = {}) => {
  const dati = statoIniziale("base", {
    classe: "3A LIC",
    codice: "26_FGLB04_S1",
    docente: "Nichetti GB",
  });
  return {
    onSalva,
    ...render(
      <FinestraAttestati
        aperta
        onChiudi={vi.fn()}
        dati={dati}
        calc={{
          righe: [
            {
              posizione: 1,
              nome: "ROSSI MARIO",
              classe: "3A LIC",
              chiave: "ROSSI|MARIO",
              cf: "RSSMRA08A01D150A",
              presente: true,
            },
            {
              posizione: 2,
              nome: "BIANCHI LUCA",
              classe: "3A LIC",
              chiave: "BIANCHI|LUCA",
              cf: "BNCLCU08B02D150B",
              presente: true,
            },
          ],
          esiti: [
            {
              chiave: "ROSSI|MARIO",
              stato: "presente",
              ore: [["08:00-09:00"]],
              motivi: [],
            },
            {
              chiave: "BIANCHI|LUCA",
              stato: "presente",
              ore: [["08:00-09:00"]],
              motivi: [],
            },
          ],
          svolti: [true],
          omonimiAperti: [],
        }}
        anagrafica={anagrafica}
        classeCorso="3A LIC"
        sedute={["s1"]}
        prefisso="26-27_"
        emessi={emessi}
        immagini={{}}
        onSalva={onSalva}
      />,
    ),
  };
};

describe("Anteprima attestato in FinestraAttestati", () => {
  it("apre l'anteprima dal pulsante in fondo, scorre Precedente/Successivo e non salva nulla", () => {
    const { onSalva } = monta();
    fireEvent.click(screen.getByRole("button", { name: "Anteprima attestato" }));

    expect(screen.getByText(/Anteprima attestato · ROSSI MARIO \(1 di 2\)/)).toBeTruthy();
    expect(screen.getByText("Anteprima — non emesso")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Precedente" })).toHaveProperty("disabled", true);

    fireEvent.click(screen.getByRole("button", { name: "Successivo" }));
    expect(screen.getByText(/Anteprima attestato · BIANCHI LUCA \(2 di 2\)/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Successivo" })).toHaveProperty("disabled", true);

    fireEvent.click(screen.getByRole("button", { name: "Precedente" }));
    expect(screen.getByText(/Anteprima attestato · ROSSI MARIO \(1 di 2\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Chiudi anteprima" }));
    expect(onSalva).not.toHaveBeenCalled();
  });

  it("apre l'anteprima direttamente dal pulsante sulla riga", () => {
    const { onSalva } = monta();
    fireEvent.click(screen.getByRole("button", { name: "Anteprima BIANCHI LUCA" }));

    expect(screen.getByText(/Anteprima attestato · BIANCHI LUCA \(2 di 2\)/)).toBeTruthy();
    expect(screen.getByText("Anteprima — non emesso")).toBeTruthy();
    expect(onSalva).not.toHaveBeenCalled();
  });

  it("consente l'anteprima anche quando nessuno ha ancora consegnato il test", () => {
    consegneCorrenti = [];
    const { onSalva } = monta();
    const pulsante = screen.getByRole("button", { name: "Anteprima attestato" });
    expect(pulsante).toHaveProperty("disabled", false);

    fireEvent.click(pulsante);
    expect(screen.getByText(/Anteprima attestato · ROSSI MARIO \(1 di 2\)/)).toBeTruthy();
    expect(screen.getByText("Anteprima — test non ancora consegnato")).toBeTruthy();
    expect(onSalva).not.toHaveBeenCalled();
  });
});
