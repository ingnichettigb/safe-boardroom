/**
 * File: date-previste.test.tsx
 * Percorso: src/test/date-previste.test.tsx
 * Data: 25/12/2026
 * Modifica: verifica salvataggio delle aule sulle sedute collegate senza operazioni sugli inviti.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DatePreviste } from "@/features/date-previste/dialogo/DatePreviste";
import type { Session } from "@/lib/safeboard";

const mocks = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), filter: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));

const session = {
  id: "seconda", code: "ABC123", owner_id: "owner", title: null,
  class_name: null, course_code: null, locked: false,
  course_kind: "aggiornamento_preposti", sitting: 2, first_session_id: "prima",
  planned_dates: ["2026-12-26", "2026-12-27"],
  planned_times: ["09:00-12:00", "09:00-12:00"],
  planned_rooms: ["Aula 1", "Aula 2"],
} as Session;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.from.mockReturnValue({ update: mocks.update });
  mocks.update.mockReturnValue({ or: mocks.filter });
  mocks.filter.mockResolvedValue({ error: null });
});
afterEach(cleanup);

describe("Salvataggio aula separato dagli inviti", () => {
  it.each(["Aula Magna", ""])("salva l'aula della seconda seduta (%s) senza toccare gli inviti", async (aula) => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><DatePreviste s={session} /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: /^Date e aula$/ }));
    fireEvent.change(screen.getByLabelText("Aula 2ª seduta (facoltativa)"), { target: { value: aula } });
    fireEvent.click(screen.getByRole("button", { name: /^Salva date, orari e aula$/ }));
    await waitFor(() => expect(mocks.filter).toHaveBeenCalledWith("id.eq.prima,first_session_id.eq.prima"));
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({
      planned_dates: session.planned_dates, planned_times: session.planned_times,
      planned_rooms: ["Aula 1", aula],
    });
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith("sessions");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});