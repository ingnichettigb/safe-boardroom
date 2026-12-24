import { describe, expect, it } from "vitest";
import { CORSI, oreSedute, primaDellUltimaSeduta, statoIniziale } from "@/features/registro/corsi";
import { valuta } from "@/features/registro/ordine";
import { etichettaCorso } from "@/features/registro/sedute";
import { statoInizialeVerbali } from "@/features/registro/verbali";

const kind = "aggiornamento_specifico" as const;

describe("Aggiornamento specifico", () => {
  it("ha 6 ore, 2 sedute e i 40 argomenti dello Specifico", () => {
    const d = statoIniziale({ kind, classe: "4A", codice: "26_FAL006_S1", data: "", nomi: [], nSedute: 2 });
    expect(d.blocchi).toHaveLength(6);
    expect(d.oreSedute).toEqual([3, 3]);
    expect(CORSI[kind].sedute).toBe(2);
    expect(d.argomenti).toHaveLength(40);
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
    expect(etichettaCorso({ course_kind: kind, sitting: 1 })).toBe("Aggiornamento specifico · seduta 1");
  });
});
