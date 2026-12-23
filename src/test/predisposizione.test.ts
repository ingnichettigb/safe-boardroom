import { describe, expect, it } from "vitest";
import { ALL_SEATS } from "@/features/presenze/aula";
import { bancoPerSpostamento, calcolaPosti, type Previsto } from "@/features/presenze/predisposizione/calcolo";

const p = (last_name: string, first_name = "Anna"): Previsto => ({ last_name, first_name, class_name: "3A", fiscal_code: `${last_name}-${first_name}` });
const o = (id: string, seat_id: string, student_name: string, min = 0) => ({ id, seat_id, student_name, student_class: "3A", created_at: `2026-12-23T08:0${min}:00Z`, note: "" });
const [a, b, c, d] = ALL_SEATS as [string, string, string, string];
const mappa = (r: ReturnType<typeof calcolaPosti>) => Object.fromEntries([...r.previsti].map(([s, x]) => [x.last_name, s]));
const tre = [p("Verdi"), p("Bianchi"), p("Rossi")];

describe("posti previsti", () => {
  it("ordina per cognome e salta i banchi nascosti", () => {
    expect(mappa(calcolaPosti(tre, [], [b]))).toEqual({ Bianchi: a, Rossi: c, Verdi: d });
  });
  it("chi arriva libera il suo banco e l'azzurro scavalcato lo prende", () => {
    const prima = calcolaPosti(tre, [], []);
    const dopo = calcolaPosti(tre, [o("1", a, "ANNA ROSSI")], [], prima.memoria);
    expect(mappa(dopo)).toEqual({ Bianchi: b, Verdi: c });
    expect(dopo.contatori).toEqual({ iscritti: 3, presenti: 1, assenti: 2, aggiunti: 0 });
    expect(mappa(calcolaPosti(tre, [o("1", a, "ANNA ROSSI")], [], dopo.memoria))).toEqual(mappa(dopo));
  });
  it("un aggiunto sposta l'azzurro nel primo banco libero", () => {
    const r = calcolaPosti(tre, [o("1", a, "Neri Ugo")], []);
    expect(mappa(r)).toEqual({ Bianchi: d, Rossi: b, Verdi: c });
    expect([...r.aggiunti]).toEqual(["1"]);
  });
  it("banco spento: si ricolloca solo quel nome", () => {
    const prima = calcolaPosti(tre, [], []);
    expect(mappa(calcolaPosti(tre, [], [a], prima.memoria))).toEqual({ Bianchi: d, Rossi: b, Verdi: c });
  });
  it("senza posti resta nell'elenco Senza banco", () => {
    const r = calcolaPosti(tre, [], ALL_SEATS.slice(2));
    expect(r.senzaBanco.map((x) => x.last_name)).toEqual(["Verdi"]);
  });
  it("segnala la doppia registrazione e conta una persona", () => {
    const r = calcolaPosti(tre, [o("1", a, "Rossi Anna"), o("2", d, "Anna Rossi", 1)], []);
    expect([...r.doppioni].sort()).toEqual(["1", "2"]);
    expect(r.contatori).toEqual({ iscritti: 3, presenti: 1, assenti: 2, aggiunti: 0 });
  });
  it("sceglie il banco per chi va spostato", () => {
    expect(bancoPerSpostamento(a, [], [a], new Set([b]))).toBe(c);
    expect(bancoPerSpostamento(a, ALL_SEATS.slice(2), [a], new Set([b]))).toBe(b);
    expect(bancoPerSpostamento(a, ALL_SEATS.slice(2), [a, b], new Set())).toBeNull();
  });
});
