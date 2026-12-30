/** File: src/test/corso-specifico-4h.test.ts | Progetto: SafeBoard | Data: 30/12/2026 | Scopo: Corso specifico 4 ore. */
import { describe, expect, it } from "vitest";
import { oreCorso, sottotitoloAttestato } from "@/features/attestati/dati";
import { CORSI, statoIniziale } from "@/features/registro/corsi";
import { etichettaCorso } from "@/features/registro/sedute";
import { COLORI } from "@/features/sessioni/colori";
import { livelloDaSigla, rischioAttestato } from "@/features/specifico_4h/rischio";
import { TEST } from "@/features/test/index";
import { NOME_CORSO } from "@/features/test/tipi";

const stato = (codice: string) =>
  statoIniziale({
    kind: "specifico_4h",
    classe: "4C",
    codice,
    data: "30/12/2026",
    nomi: ["Rossi Mario"],
  });

describe("corso specifico 4 ore", () => {
  it("1 seduta, 4 ore, argomenti e norma dello Specifico", () => {
    const c = CORSI.specifico_4h;
    expect([c.sedute, c.ore, c.monteOre]).toEqual([1, 4, "04"]);
    expect(c.argomenti).toBe(CORSI.specifico.argomenti);
    expect(c.norma).toBe(CORSI.specifico.norma);
    expect(stato("26_FSLPI04_S1").blocchi).toHaveLength(4);
    expect(Object.keys(CORSI).indexOf("specifico_4h")).toBe(
      Object.keys(CORSI).indexOf("specifico") + 1,
    );
  });
  it("colore, nomi e sottotitolo", () => {
    expect(COLORI["specifico_4h"]).toEqual({ colore: "#f97316", nome: "Specifico 4h" });
    expect(NOME_CORSO.specifico_4h).toBe("Corso Specifico 4 ore");
    expect(etichettaCorso({ course_kind: "specifico_4h" })).toBe("Specifico 4 ore");
    expect(sottotitoloAttestato("specifico_4h")).toBe("Formazione Specifica");
  });
  it("35 domande proprie, uguali allo Specifico ma indipendenti", () => {
    expect(TEST.specifico_4h).toHaveLength(35);
    expect(TEST.specifico_4h).toEqual(TEST.specifico);
    expect(TEST.specifico_4h).not.toBe(TEST.specifico);
  });
  it.each(["26_FSLP04_S1", "26_FSLPI04_S1"])("%s vale 4 ore", (codice) =>
    expect(oreCorso(codice, "specifico_4h").ore).toBe(4),
  );
  it("preselezione della durata secondo la sigla", () => {
    expect(stato("26_FSLP04_S1").durataSel).toBe(0);
    expect(stato("26_FSLPI04_S1").durataSel).toBe(1);
    expect(stato("ABC#1").durataSel).toBe(1);
  });
  it("rischio sull'attestato solo per i corsi specifici", () => {
    expect(rischioAttestato("specifico_4h", "26_FSLP04_S1")).toBe("Rischio basso");
    expect(rischioAttestato("specifico_4h", "26_FSLPI04_S2")).toBe("Rischio medio");
    expect(rischioAttestato("specifico", "26_FSLP08_S1")).toBe("Rischio medio");
    expect(rischioAttestato("specifico", "26_FSLP12_S1")).toBe("Rischio alto");
    expect(rischioAttestato("integrazione", "26_FSLP04_S1")).toBe("");
    expect(livelloDaSigla("ABC#1")).toBeNull();
  });
});
