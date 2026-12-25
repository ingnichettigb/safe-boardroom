/**
 * File:        corso-aggiornamento-preposti.test.ts
 * Percorso:    src/test/corso-aggiornamento-preposti.test.ts
 * Ultima mod.: 25/12/2026
 * Scopo:       Regole del corso Aggiornamento preposti.
 */
import { describe, expect, it } from "vitest";
import { CORSI, oreSedute, primaDellUltimaSeduta, statoIniziale } from "@/features/registro/corsi";
import { valuta } from "@/features/registro/ordine";
import { etichettaCorso } from "@/features/registro/sedute";
import { statoInizialeVerbali } from "@/features/registro/verbali";
import { TEST } from "@/features/test";

const kind = "aggiornamento_preposti" as const;

describe("Aggiornamento preposti", () => {
  it("ha 6 ore, 2 sedute e 21 argomenti propri", () => {
    const d = statoIniziale({ kind, classe: "4A", codice: "26_FLAP06_S1", data: "", nomi: [], nSedute: 2 });
    expect(d.blocchi).toHaveLength(6);
    expect(d.oreSedute).toEqual([3, 3]);
    expect(CORSI[kind].sedute).toBe(2);
    expect(d.argomenti).toHaveLength(21);
    expect(statoInizialeVerbali({ kind, classe: "4A", codiceCorso: "x", data: "", iscritti: 1, presenti: 1 }).monteOre).toBe("06/06");
  });
  it("ripartisce le ore dagli orari ufficiali, solo a ore intere", () => {
    expect(oreSedute(kind, ["08:00-10:00", "08:00-12:00"])).toEqual([2, 4]);
    expect(oreSedute(kind, ["08:00-12:00", "08:00-10:00"])).toEqual([4, 2]);
    expect(oreSedute(kind, ["08:00-10:30", "08:00-11:30"])).toEqual([3, 3]);
    expect(oreSedute(kind, [])).toEqual([3, 3]);
  });
  it("conta le presenze sulle ore di ogni seduta", () => {
    const riga = { key: "a", nome: "ROSSI MARIO", classe: "4A", iscritto: true, giorno: 0 };
    const p = [{ student_name: "ROSSI MARIO" }];
    const v = valuta([riga], [p, p], 2, 6, {}, [2, 4]);
    expect(v.esiti[0]!.ore.map((o) => o.length)).toEqual([2, 4]);
  });
  it("gestisce le sedute e l'etichetta", () => {
    expect(primaDellUltimaSeduta({ course_kind: kind, sitting: 1 })).toBe(true);
    expect(primaDellUltimaSeduta({ course_kind: kind, sitting: 2 })).toBe(false);
    expect(etichettaCorso({ course_kind: kind, sitting: 1 })).toBe("Aggiornamento preposti · seduta 1");
  });
  it("ha domande e argomenti separati dal corso Preposti", () => {
    expect(TEST[kind]).toHaveLength(35);
    expect(TEST[kind]).not.toBe(TEST.preposti);
    expect(CORSI[kind].argomenti).not.toBe(CORSI.preposti.argomenti);
    expect(CORSI[kind].argomenti).toEqual(CORSI.preposti.argomenti);
  });
});
