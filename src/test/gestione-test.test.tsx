/**
 * File: gestione-test.test.tsx
 * Percorso: src/test/gestione-test.test.tsx
 * Revisione: 02
 * Data: 30/12/2026
 * Modifica: verifica PDF della bozza attiva, senza soluzioni, oltre alla selezione del corso.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GestioneTest } from "@/features/test/gestione/GestioneTest";
import { NOME_CORSO } from "@/features/test/tipi";

const mocks = vi.hoisted(() => ({
  search: {} as { kind?: string; g?: unknown }, navigate: vi.fn(), eq: vi.fn(),
  user: { id: "owner" }, pdf: vi.fn(),
}));
vi.mock("@/features/test/pdf-bianco", () => ({ scaricaPdfBianco: mocks.pdf }));
vi.mock("@tanstack/react-router", () => ({
  getRouteApi: () => ({ useSearch: () => mocks.search, useNavigate: () => mocks.navigate }),
  Link: () => null,
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock("@/features/test/identita/db", () => ({ dbAccesso: () => ({
  from: () => ({ select: () => ({ eq: mocks.eq }) }),
}) }));
vi.mock("@/features/test/gestione/GestioneGradimento", () => ({ GestioneGradimento: () => <p>Editor gradimento</p> }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.search = {};
  mocks.eq.mockReturnValue({ maybeSingle: async () => ({ data: {
    draft: [{ testo: "Domanda del corso selezionato", opzioni: ["A", "B", "C"], esatta: 1, attiva: true }], draw: null,
  }, error: null }) });
});
afterEach(cleanup);

describe("Gestione test del corso aperto", () => {
  it("crea il PDF con tutte le domande attive aggiornate, senza chiavi e senza estrazione", async () => {
    mocks.search = { kind: "preposti" };
    mocks.eq.mockReturnValue({ maybeSingle: async () => ({ data: {
      draft: Array.from({ length: 36 }, (_, i) => ({ testo: `Domanda ${i + 1}`, opzioni: ["A", "B", "C"], esatta: 2, attiva: i < 35 })), draw: 10,
    }, error: null }) });
    render(<GestioneTest />);
    const testi = await screen.findAllByLabelText("Testo");
    fireEvent.change(testi[0]!, { target: { value: "Domanda modificata" } });
    fireEvent.click(screen.getByRole("button", { name: "Crea PDF" }));
    await waitFor(() => expect(mocks.pdf).toHaveBeenCalledOnce());
    const dati = mocks.pdf.mock.calls[0]?.[0];
    expect(dati).toMatchObject({ kind: "preposti", versione: null });
    expect(dati.domande).toHaveLength(35);
    expect(dati.domande[0]).toEqual({ testo: "Domanda modificata", opzioni: ["A", "B", "C"] });
    expect(dati.domande.every((d: object) => !("esatta" in d))).toBe(true);
    expect(mocks.pdf.mock.calls[0]?.[1]).toBe("preposti_test_bianco");
  });
  it("non permette il PDF senza domande attive", async () => {
    mocks.eq.mockReturnValue({ maybeSingle: async () => ({ data: { draft: [], draw: null }, error: null }) });
    await act(async () => { render(<GestioneTest />); });
    expect(screen.getByRole("button", { name: "Crea PDF" })).toBeDisabled();
  });
  it.each(Object.keys(NOME_CORSO))("apre e carica il test %s", async (kind) => {
    mocks.search = { kind };
    render(<GestioneTest />);
    expect(screen.getByRole("combobox", { name: "Corso" })).toHaveValue(kind);
    await waitFor(() => expect(mocks.eq).toHaveBeenCalledWith("kind", kind));
    expect(await screen.findByDisplayValue("Domanda del corso selezionato")).toBeInTheDocument();
  });
  it.each([undefined, "inesistente", "toString"])("usa Base per un accesso senza corso valido (%s)", async (kind) => {
    mocks.search = kind === undefined ? {} : { kind };
    render(<GestioneTest />);
    await waitFor(() => expect(mocks.eq).toHaveBeenCalledWith("kind", "base"));
    expect(screen.getByRole("combobox", { name: "Corso" })).toHaveValue("base");
  });
  it("consente di scegliere un altro corso e carica le sue domande", async () => {
    mocks.search = { kind: "aggiornamento_preposti" };
    mocks.navigate.mockImplementation(({ search }: { search: (prev: typeof mocks.search) => typeof mocks.search }) => {
      mocks.search = search(mocks.search);
    });
    const view = render(<GestioneTest />);
    await screen.findByDisplayValue("Domanda del corso selezionato");
    fireEvent.change(screen.getByRole("combobox", { name: "Corso" }), { target: { value: "specifico" } });
    expect(mocks.search.kind).toBe("specifico");
    view.rerender(<GestioneTest />);
    await waitFor(() => expect(mocks.eq).toHaveBeenLastCalledWith("kind", "specifico"));
    expect(screen.getByRole("combobox", { name: "Corso" })).toHaveValue("specifico");
  });
  it("conserva l'accesso diretto al gradimento", async () => {
    mocks.search = { g: 1 };
    await act(async () => { render(<GestioneTest />); });
    expect(screen.getByText("Editor gradimento")).toBeInTheDocument();
  });
});