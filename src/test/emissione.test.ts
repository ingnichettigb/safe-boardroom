import { describe, expect, it } from "vitest";
import { avvisoRistampa, chiaveEmessa, chiaveImmagine, conStampa, etichettaStampe, primaDelTest, type Emessi } from "@/features/attestati/emissione";

const consegna = { cf: "X", submitted_at: "2026-12-21T10:00:00Z", score: 1, domande: 1 };

describe("emissione degli attestati", () => {
  it("mai prima del giorno del test", () => {
    expect(primaDelTest("2026-12-20T12:00:00Z", consegna)).toBe(true);
    expect(primaDelTest("2026-12-21T06:00:00Z", consegna)).toBe(false);
    expect(primaDelTest("2026-12-26T12:00:00Z", consegna)).toBe(false);
  });
  it("ritrova l'emesso per codice fiscale o, senza scheda, per nome", () => {
    const e = { ABC: { voce: { nome: "ROSSI ANNA" } } } as unknown as Emessi;
    expect(chiaveEmessa({ nome: "ALTRO", scheda: { fiscal_code: "abc " } as never }, e)).toBe("ABC");
    expect(chiaveEmessa({ nome: "ROSSI ANNA", scheda: null }, e)).toBe("ABC");
    expect(chiaveEmessa({ nome: "ROSSI ANNA", scheda: { fiscal_code: "ZZZ" } as never }, e)).toBeNull();
  });
  it("intestazione predefinita: nessuna copia", () => expect(chiaveImmagine("")).toBe(""));
  it("prima stampa: nessun avviso; ristampa: dice quante volte e chiede conferma", () => {
    expect(avvisoRistampa([{ nome: "ROSSI ANNA", stampe: 0 }])).toBeNull();
    expect(avvisoRistampa([{ nome: "ROSSI ANNA", stampe: 1 }])).toBe(
      "Hai già stampato l'attestato di ROSSI ANNA 1 volta.\nVuoi stampare comunque?",
    );
    expect(
      avvisoRistampa([
        { nome: "ROSSI ANNA", stampe: 2 },
        { nome: "BIANCHI UGO", stampe: 0 },
        { nome: "VERDI LEA", stampe: 3 },
      ]),
    ).toBe(
      "Hai già stampato 2 di questi 3 attestati:\nROSSI ANNA: 2 volte\nVERDI LEA: 3 volte\nVuoi stampare comunque?",
    );
  });
  it("ogni stampa avviata conta una volta in più, solo per gli attestati stampati", () => {
    const e = { A: { il: "x" }, B: { il: "y", stampe: 2 } } as unknown as Emessi;
    const dopo = conStampa(conStampa(e, ["A", "B", "ZZZ"]), ["A"]);
    expect(dopo["A"]!.stampe).toBe(2);
    expect(dopo["B"]!.stampe).toBe(3);
    expect(dopo["ZZZ"]).toBeUndefined();
    expect(e["A"]!.stampe).toBeUndefined();
    expect(etichettaStampe(e["A"])).toBe("");
    expect(etichettaStampe(dopo["B"])).toBe("Stampato 3 volte");
  });
});
