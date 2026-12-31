/* ==========================================================================
 * Titolo:         firma-formatore.test.tsx
 * Revisione:      01
 * Data revisione: 31/12/2026
 * Percorso:       src/test/firma-formatore.test.tsx
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Scopo:          Controlli, endpoint del telefono, finestra e stampa con la firma.
 * ========================================================================== */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  firmaValida,
  improntaCodice,
  MAX_CARATTERI_FIRMA,
  PREFISSO_PNG,
} from "@/features/firma/stato";

const rpc = vi.fn();
const salvata = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...a: unknown[]) => rpc(...a),
    from: () => ({ select: () => ({ maybeSingle: () => salvata() }) }),
  },
}));
const rpcServer = vi.fn();
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { rpc: (...a: unknown[]) => rpcServer(...a) },
}));

const PNG = `${PREFISSO_PNG}iVBORw0KGgoAAAANSUhEUg==`;
const TOKEN = "3f2b8c1e-9a4d-4e6b-8f21-0c5d7a9b1e34";

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: [], error: null });
  salvata.mockReset().mockResolvedValue({ data: null, error: null });
  rpcServer.mockReset().mockResolvedValue({ data: true, error: null });
});
afterEach(cleanup);

describe("controlli sulla firma", () => {
  it("accetta solo PNG entro il limite", () => {
    expect(firmaValida(PNG)).toBe(true);
    expect(firmaValida("data:image/jpeg;base64,iVBORw0KGgo")).toBe(false);
    expect(firmaValida(`${PREFISSO_PNG}PHN2Zz4=`)).toBe(false);
    expect(firmaValida(PNG.replace("==", "A".repeat(MAX_CARATTERI_FIRMA)))).toBe(false);
  });
  it("calcola l'impronta SHA-256", async () => {
    expect(await improntaCodice("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("invio dal telefono", () => {
  const invia = async (body: unknown) => {
    const { ricevi } = await import("@/lib/firma-qr.server");
    return ricevi(new Request("http://x", { method: "POST", body: JSON.stringify(body) }));
  };
  it("passa al database solo l'impronta del codice", async () => {
    const r = await invia({ token: TOKEN, signatureData: PNG, saveAsDefault: true });
    expect(r.status).toBe(200);
    expect(rpcServer).toHaveBeenCalledWith("firma_qr_consuma", {
      _hash: await improntaCodice(TOKEN),
      _data: PNG,
      _predefinita: true,
    });
  });
  it("risponde 410 se il QR è scaduto o già usato", async () => {
    rpcServer.mockResolvedValue({ data: false, error: null });
    const r = await invia({ token: TOKEN, signatureData: PNG, saveAsDefault: false });
    expect(r.status).toBe(410);
  });
  it("rifiuta un'immagine non valida senza toccare il database", async () => {
    const r = await invia({ token: TOKEN, signatureData: "ciao", saveAsDefault: false });
    expect(r.status).toBe(400);
    expect(rpcServer).not.toHaveBeenCalled();
  });
});

describe("finestra e stampa", () => {
  const prepara = async () => {
    const { useFirmaStampa } = await import("@/features/firma/use-firma-stampa");
    const { FinestraFirma } = await import("@/features/firma/FinestraFirma");
    const stampa = vi.fn();
    const hook = renderHook(() => useFirmaStampa("s1"));
    act(() => hook.result.current.richiedi(stampa));
    await waitFor(() => expect(hook.result.current.finestra.aperta).toBe(true));
    const vista = render(<FinestraFirma {...hook.result.current.finestra} />);
    const aggiorna = () => vista.rerender(<FinestraFirma {...hook.result.current.finestra} />);
    return { hook, stampa, aggiorna };
  };

  it("senza firma in memoria offre QR e stampa senza firma", async () => {
    const { stampa, aggiorna } = await prepara();
    expect(await screen.findByText(/Non hai ancora una firma/)).toBeTruthy();
    expect(screen.queryByText("Applica la mia firma salvata")).toBeNull();
    fireEvent.click(screen.getByText("Stampa senza firma"));
    aggiorna();
    await waitFor(() => expect(stampa).toHaveBeenCalledTimes(1), { timeout: 2000 });
  });

  it("applica la firma salvata e poi stampa", async () => {
    salvata.mockResolvedValue({ data: { signature_data: PNG }, error: null });
    const { hook, stampa, aggiorna } = await prepara();
    // Da qui il database ha la firma del corso.
    rpc.mockImplementation(async (nome: string) => ({
      data: nome === "firma_corso" ? [{ signature_data: PNG }] : null,
      error: null,
    }));
    fireEvent.click(await screen.findByText("Applica la mia firma salvata"));
    await waitFor(() => expect(hook.result.current.firma).toBe(PNG));
    expect(rpc).toHaveBeenCalledWith("applica_firma_salvata", { _session: "s1" });
    aggiorna();
    await waitFor(() => expect(stampa).toHaveBeenCalledTimes(1), { timeout: 2000 });
  });

  it("con il corso già firmato stampa senza aprire la finestra", async () => {
    rpc.mockResolvedValue({ data: [{ signature_data: PNG }], error: null });
    const { useFirmaStampa } = await import("@/features/firma/use-firma-stampa");
    const stampa = vi.fn();
    const hook = renderHook(() => useFirmaStampa("s1"));
    await waitFor(() => expect(hook.result.current.firma).toBe(PNG));
    act(() => hook.result.current.richiedi(stampa));
    expect(stampa).toHaveBeenCalledTimes(1);
    expect(hook.result.current.finestra.aperta).toBe(false);
  });
});
