/* ==========================================================================
 * Titolo:         attestati-anteprima.test.tsx
 * Revisione:      03
 * Data revisione: 31/12/2026
 * Percorso:       src/test/attestati-anteprima.test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Verifica l'anteprima scorrevole degli attestati (pulsante
 *                 su ogni riga, pulsante in fondo, Precedente/Successivo,
 *                 anteprima anche senza test consegnato) senza salvare né
 *                 contare stampe.
 * Modifiche:      Allineati i tipi mock a Consegna, SchedaAttestato,
 *                 RigaReg, EsitoRiga e statoIniziale.
 * ========================================================================== */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FinestraAttestati } from "@/features/attestati/FinestraAttestati";
import type { Consegna, SchedaAttestato } from "@/features/attestati/dati";
import type { Emessi } from "@/features/attestati/emissione";
import { statoIniziale } from "@/features/registro/corsi";

const consegneBase: Consegna[] = [
  {
    cf: "RSSMRA08A01D150A",
    submitted_at: "2026-12-01T10:00:00.000Z",
    score: 28,
    domande: 30,
  },
  {
    cf: "BNCLCU08B02D150B",
    submitted_at: "2026-12-01T10:00:00.000Z",
    score: 29,
    domande: 30,
  },
];

let consegneCorrenti = consegneBase;
const exportMock = vi.hoisted(() => ({ cartella: vi.fn(), salva: vi.fn() }));
vi.mock("@/features/attestati/salva-pdf", () => ({
  scegliCartella: exportMock.cartella,
  salvaPdfSeparati: exportMock.salva,
}));
vi.mock("@/features/firma/use-firma-stampa", () => ({
  useFirmaStampa: () => ({
    firma: "firma.png",
    richiedi: (azione: () => void) => azione(),
    apri: vi.fn(),
    finestra: {
      aperta: false,
      sessionId: "s1",
      onChiudi: vi.fn(),
      onFirmata: vi.fn(),
      onSenzaFirma: vi.fn(),
      perStampa: false,
    },
  }),
}));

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
  exportMock.cartella.mockReset().mockResolvedValue(null);
  exportMock.salva.mockReset().mockImplementation(async (a) => {
    a.progresso(a.lista.length, a.lista.length);
    await a.salvato(a.lista.map((x: { cf: string }) => x.cf));
    return a.lista.length;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const anagrafica: SchedaAttestato[] = [
  {
    id: "a1",
    fiscal_code: "RSSMRA08A01D150A",
    last_name: "ROSSI",
    first_name: "MARIO",
    class_name: "3A LIC",
    birth_place: "CREMONA",
    birth_date: "2008-01-01",
    sex: "M",
  },
  {
    id: "a2",
    fiscal_code: "BNCLCU08B02D150B",
    last_name: "BIANCHI",
    first_name: "LUCA",
    class_name: "3A LIC",
    birth_place: "CREMONA",
    birth_date: "2008-02-02",
    sex: "M",
  },
];

const monta = (onSalva = vi.fn().mockResolvedValue(true), emessi: Emessi = {}) => {
  const dati = statoIniziale({
    kind: "base",
    classe: "3A LIC",
    codice: "26_FGLB04_S1",
    data: "01/12/2026",
    nomi: ["ROSSI MARIO", "BIANCHI LUCA"],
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
              key: "ROSSI|MARIO",
              nome: "ROSSI MARIO",
              classe: "3A LIC",
              iscritto: true,
              giorno: 0,
              cf: "RSSMRA08A01D150A",
            },
            {
              key: "BIANCHI|LUCA",
              nome: "BIANCHI LUCA",
              classe: "3A LIC",
              iscritto: true,
              giorno: 0,
              cf: "BNCLCU08B02D150B",
            },
          ],
          esiti: [
            {
              ore: [[true, true, true, true]],
              perse: 0,
              frequentate: 4,
              oltre: false,
              esito: "presente",
              asterisco: false,
              giorniRiconosciuti: [true],
              oreRiconosciute: 4,
            },
            {
              ore: [[true, true, true, true]],
              perse: 0,
              frequentate: 4,
              oltre: false,
              esito: "presente",
              asterisco: false,
              giorniRiconosciuti: [true],
              oreRiconosciute: 4,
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

describe("Pulsante PDF separati", () => {
  it("un clic esporta tutti i selezionati con i nomi attuali, firma e un conteggio ciascuno", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const { onSalva } = monta();
    fireEvent.click(screen.getByRole("button", { name: "Tutti insieme, un file per ogni alunno" }));
    await waitFor(() => expect(exportMock.salva).toHaveBeenCalledTimes(1));
    const a = exportMock.salva.mock.calls[0]![0];
    expect(a.lista).toHaveLength(2);
    expect(a.lista[0].file).toContain(
      "26-27_06_Generale_BASE_2026_ROSSI_MARIO_3A_LIC_26_FGLB04_S1_1-2",
    );
    expect(a.lista[1].file).toContain("BIANCHI_LUCA");
    expect(a.lista.every((x: { firma: string }) => x.firma === "firma.png")).toBe(true);
    await waitFor(() => expect(screen.getByText(/Download ZIP avviato: 2 PDF/)).toBeTruthy());
    const ultima = onSalva.mock.calls.at(-1)![0];
    expect(Object.values(ultima.emessi).map((e: any) => e.stampe)).toEqual([1, 1]);
  });
  it("esclude le righe deselezionate e passa la cartella scelta una sola volta", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const cartella = { name: "Corso" };
    exportMock.cartella.mockResolvedValue(cartella);
    monta();
    fireEvent.click(screen.getByRole("checkbox", { name: "Seleziona BIANCHI LUCA" }));
    fireEvent.click(screen.getByRole("button", { name: "Tutti insieme, un file per ogni alunno" }));
    await waitFor(() => expect(exportMock.salva).toHaveBeenCalledTimes(1));
    expect(exportMock.cartella).toHaveBeenCalledTimes(1);
    expect(exportMock.salva.mock.calls[0]![0].cartella).toBe(cartella);
    expect(exportMock.salva.mock.calls[0]![0].lista).toHaveLength(1);
  });
  it("annullare la scelta della cartella non emette, non esporta e non conta nulla", async () => {
    exportMock.cartella.mockRejectedValue(new DOMException("annullato", "AbortError"));
    const { onSalva } = monta();
    fireEvent.click(screen.getByRole("button", { name: "Tutti insieme, un file per ogni alunno" }));
    await waitFor(() =>
      expect(screen.getByText("Operazione annullata: nessun PDF salvato.")).toBeTruthy(),
    );
    expect(exportMock.salva).not.toHaveBeenCalled();
    expect(onSalva).not.toHaveBeenCalled();
  });
});
