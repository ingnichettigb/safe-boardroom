/**
 * File: registro.test.ts
 * Percorso: src/test/registro.test.ts
 * Ultima mod.: 29/12/2026
 * Scopo: regole del Registro e numerazione delle aggiunte.
 * Modifica: 29/12/2026: posizione del Registro nella mappa aula.
 */

import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import type { Occupant } from "@/features/presenze/aula";
import {
  REGISTRO_PRINT_A4_CSS,
  codiceRegistro,
  posizioniRegistro,
  sessionDateLabel,
  sortOccupantsByName,
} from "@/features/registro/registro";
import { CORSI, oreDaIntervallo, rimuoviArgomentoExtra, statoIniziale } from "@/features/registro/corsi";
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

    render(createElement(PaginaOre, { dati, parte: 0, set: () => {}, setBlocco: () => {} }));

    const primo = screen.getAllByText("1;")[0];
    const secondo = screen.getAllByText("2;")[0];
    if (!primo || !secondo) throw new Error("Spunte argomenti mancanti");

    fireEvent.focus(primo.closest("span")!);
    const tipNonSel = await screen.findByRole("tooltip");
    expect(tipNonSel.textContent).toContain("concetti di rischio");
    expect(tipNonSel.textContent).not.toContain("Già selezionato");

    fireEvent.blur(primo.closest("span")!);
    await waitFor(() => expect(screen.queryByRole("tooltip")).toBeNull());
    fireEvent.focus(secondo.closest("span")!);
    const tipSel = await screen.findByRole("tooltip");
    expect(tipSel.textContent).toContain("danno");
    expect(tipSel.textContent).toContain("Già selezionato");
  });
});

// Argomenti aggiuntivi: progressivi e spunte coerenti su tutte le ore.
describe("argomenti aggiuntivi del registro", () => {
  for (const kind of ["base", "specifico", "evacuazione", "preposti", "aggiornamento_preposti"] as const) {
    it(`accoda gli argomenti salvati nel corso ${kind}`, () => {
      const d = statoIniziale({ kind, classe: "4C", codice: "ABC123", data: "", nomi: [], argomentiExtra: [{ id: "extra1", text: "Argomento personalizzato" }] });
      const a = d.argomenti.at(-1);
      expect(a).toEqual({ n: CORSI[kind].argomenti.length + 1, testo: "Argomento personalizzato", trattato: false, extraId: "extra1" });
      expect(d.blocchi.every((b) => b.argomenti.length === 0)).toBe(true);
    });
  }
  it("rimuove un'aggiunta riallineando le spunte su tutte le pagine", () => {
    const d = statoIniziale({ kind: "specifico", classe: "4C", codice: "ABC123", data: "", nomi: [], argomentiExtra: [{ id: "e1", text: "Primo" }, { id: "e2", text: "Secondo" }] });
    const n = CORSI.specifico.argomenti.length + 1;
    d.blocchi = d.blocchi.map((b, i) => ({ ...b, argomenti: i === 0 ? [1, n] : i === 7 ? [n + 1] : [] }));
    const result = rimuoviArgomentoExtra(d, n);
    expect(result.blocchi[0]?.argomenti).toEqual([1]);
    expect(result.blocchi[7]?.argomenti).toEqual([n]);
    expect(result.argomenti.at(-1)).toMatchObject({ n, extraId: "e2", trattato: true });
    expect(d.argomenti.at(-1)?.n).toBe(n + 1);
  });
  it("non rimuove gli argomenti standard", () => {
    const d = statoIniziale({ kind: "base", classe: "4C", codice: "ABC123", data: "", nomi: [] });
    expect(rimuoviArgomentoExtra(d, 1)).toBe(d);
  });
});

describe("orari ufficiali", () => {
  it("divide l'orario in ore da 60 minuti e scarta quelli non validi", () => {
    expect(oreDaIntervallo("08:30-10:00")).toEqual([
      { dalle: "08:30", alle: "09:30" },
      { dalle: "09:30", alle: "10:00" },
    ]);
    for (const x of ["", "08:00-", "12:00-08:00", "08:00-13:00"]) expect(oreDaIntervallo(x)).toEqual([]);
  });
  it("compila le ore di ogni seduta", () => {
    const d = statoIniziale({ kind: "specifico", classe: "4C", codice: "X", data: "", nomi: [], orariSedute: ["08:00-12:00", "14:00-18:00"] });
    expect(d.blocchi[3]).toMatchObject({ dalle: "11:00", alle: "12:00" });
    expect(d.blocchi[4]).toMatchObject({ dalle: "14:00", alle: "15:00" });
  });
});

describe("posizioniRegistro", () => {
  it("numera i presenti come nel Registro e lascia la riga vuota per gli assenti", () => {
    const righe = [{ nome: "AMIGHINI MARTA" }, { nome: "BIANCHI LUCA" }, { nome: "CASANA ELEONORA" }];
    const { numeri, tabella } = posizioniRegistro(righe, [occ("c", "Casana  Eleonora"), occ("a", "AMIGHINI MARTA")]);
    expect(numeri.get("a")).toBe(1);
    expect(numeri.get("c")).toBe(3);
    expect(tabella.map((r) => [r.n, r.p?.id ?? null])).toEqual([[1, "a"], [2, null], [3, "c"]]);
  });

  it("riconosce il nome usato prima della correzione e mette in coda chi non è nel Registro", () => {
    const { numeri, tabella } = posizioniRegistro(
      [{ nome: "ROSSI MARIO", alias: "ROSI MARIO" }],
      [occ("x", "ZETA ANNA"), occ("r", "ROSI MARIO")],
    );
    expect(numeri.get("r")).toBe(1);
    expect(numeri.has("x")).toBe(false);
    expect(tabella.map((r) => [r.n, r.p?.id ?? null])).toEqual([[1, "r"], [null, "x"]]);
  });
});
