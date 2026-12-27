/* File: src/test/pubblica-pdf-barre.test.tsx | Progetto: SafeBoard | Data: 27/12/2026 | Scopo: barre di scorrimento del telecomando PDF */
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const eventi: Record<string, (m: { payload: unknown }) => void> = {};
vi.mock("@/integrations/supabase/client", () => {
  const canale = {
    on: (_t: string, f: { event: string }, fn: (m: { payload: unknown }) => void) => {
      eventi[f.event] = fn;
      return canale;
    },
    subscribe: () => canale,
    send: vi.fn(),
    unsubscribe: vi.fn(),
  };
  return { supabase: { channel: () => canale, removeChannel: vi.fn() } };
});

import { applicaScorrimento, calcolaBarre } from "@/features/pubblica-pdf/telecomando";
import { TelecomandoPdf } from "@/features/pubblica-pdf/TelecomandoPdf";

afterEach(cleanup);
const schermo = 16 / 9;

describe("comparsa e posizione", () => {
  it("pagina intera: nessuna barra", () =>
    expect(calcolaBarre({ x: 0, y: 0, w: 0.5 }, schermo, 0, 1.41, true)).toMatchObject({ xAttiva: false, yAttiva: false }));
  it("pagina che entra nello schermo: nessuna barra", () =>
    expect(calcolaBarre({ x: 0, y: 0, w: 1 }, schermo, 0, 0.5, false)).toMatchObject({ xAttiva: false, yAttiva: false }));
  it("solo verticale", () =>
    expect(calcolaBarre({ x: 0, y: 0, w: 1 }, schermo, 0, 1.41, false)).toMatchObject({ xAttiva: false, yAttiva: true }));
  it("solo orizzontale", () =>
    expect(calcolaBarre({ x: 0.25, y: 0, w: 0.5 }, schermo, 0, 0.2, false)).toEqual({ xAttiva: true, x: 0.5, yAttiva: false, y: 0 }));
  it("entrambe, con posizioni limitate a 0..1", () =>
    expect(calcolaBarre({ x: 9, y: -9, w: 0.5 }, schermo, 2, 1.41, false)).toEqual({ xAttiva: true, x: 1, yAttiva: true, y: 0 }));
  it("lo scorrimento resta nella pagina", () => {
    const v = applicaScorrimento({ x: 0, y: 2, w: 0.5 }, { x: 5, y: 1 }, schermo, 2, 1.41);
    expect(v.x).toBe(0.5);
    expect(v.y).toBeCloseTo(2 + 1.41 - 0.5 / schermo);
    expect(applicaScorrimento(v, { y: -1 }, schermo, 2, 1.41)).toMatchObject({ x: 0.5, y: 2 });
  });
});

it("sul telefono le barre compaiono e spariscono quando lo dice la regia", () => {
  render(<TelecomandoPdf />);
  expect(screen.queryByRole("slider")).toBeNull();
  act(() => eventi["barre"]!({ payload: { barre: { yAttiva: true, y: 0.3, xAttiva: true, x: 0 }, congelato: true } }));
  expect(screen.getByRole("slider", { name: "Scorri pagina in verticale" }).getAttribute("aria-valuenow")).toBe("30");
  expect(screen.getByRole("slider", { name: "Scorri pagina in orizzontale" })).toBeTruthy();
  expect(screen.getByText("Schermo congelato")).toBeTruthy();
  act(() => eventi["barre"]!({ payload: { barre: { yAttiva: false, y: 0, xAttiva: false, x: 0 }, congelato: false } }));
  expect(screen.queryByRole("slider")).toBeNull();
});
