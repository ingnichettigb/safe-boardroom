/* ==========================================================================
 * Titolo:         registro-ordine.test.ts
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/test/registro-ordine.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Registro presenze con ore spuntate, ordine confermabile, limite 35 e subentro.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import { ordinaRegistro, valuta } from "@/features/registro/ordine";

const iscritti = [{ cf: "B", nome: "ROSSI MARIO", classe: "A" }, { cf: "A", nome: "BIANCHI ANNA", classe: "A" }];
const p = (student_name: string) => ({ student_name });
const nomi = (r: { nome: string }[]) => r.map((x) => x.nome);

describe("registro presenze", () => {
  const g1 = [p("Bianchi Anna"), p("VERDI UGO")];
  const g2 = [p("BIANCHI ANNA"), p("AZZI LEA"), p("ROSSI MARIO")];
  const primo = ordinaRegistro(iscritti, [g1], {});
  it("mette gli iscritti e poi gli aggiunti", () => expect(nomi(primo.righe)).toEqual(["BIANCHI ANNA", "ROSSI MARIO", "VERDI UGO"]));
  const s = { confermati: 1, righe: primo.base };
  const due = ordinaRegistro(iscritti, [g1, g2], s);
  it("non cambia i numeri e accoda i nuovi", () => expect(nomi(due.righe)).toEqual(["BIANCHI ANNA", "ROSSI MARIO", "VERDI UGO", "AZZI LEA"]));
  it("il subentrante prende il numero", () => {
    const r = ordinaRegistro([iscritti[1]!], [g1], { ...s, sostituzioni: [{ esce: iscritti[0]!, entra: "NERI IDA" }] });
    expect(nomi(r.righe)).toEqual(["BIANCHI ANNA", "NERI IDA", "VERDI UGO"]);
  });
  it("assenti, da decidere e parziale a giornata", () => {
    const v = valuta(due.righe, [g1, g2], 3, 12, {});
    expect(v.esiti.map((e) => e.esito)).toEqual(["presente", "da_decidere", "da_decidere", "da_decidere"]);
    expect(valuta(due.righe, [g1], 3, 12, {}).esiti[1]!.esito).toBe("assente");
    const parz = valuta(due.righe, [g1, g2], 3, 12, { esiti: { B: { scelta: "parziale" } } });
    expect(parz.esiti[1]!.oreRiconosciute).toBe(4);
  });
});
