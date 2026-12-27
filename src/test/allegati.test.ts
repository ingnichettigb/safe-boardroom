/* File: src/test/allegati.test.ts | Progetto: SafeBoard | Data: 27/12/2026 | Scopo: ordine degli allegati nel PDF */
import { describe, expect, it } from "vitest";
import { conAllegati } from "@/features/registro/allegati";

const p = (chiave: string) => ({ chiave, nome: chiave, corpo: null });
const chiavi = (x: { chiave: string }[]) => x.map((v) => v.chiave);

describe("conAllegati", () => {
  it("mette ogni allegato dopo la sua pagina dei Verbali", () => {
    const r = conAllegati([p("verbali-6"), p("verbali-7"), p("verbali-8")], [p("grad")], [p("test")]);
    expect(chiavi(r)).toEqual(["verbali-6", "verbali-7", "grad", "verbali-8", "test"]);
  });
  it("senza Verbali mette il gradimento prima del test", () => {
    expect(chiavi(conAllegati([], [p("grad")], [p("test")]))).toEqual(["grad", "test"]);
  });
});
