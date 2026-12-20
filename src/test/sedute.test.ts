import { describe, expect, it } from "vitest";
import { statoIniziale } from "@/features/registro/corsi";
import { dataSeduta, etichettaCorso, righeAssenti, unisciSedute } from "@/features/registro/sedute";

const classe = [
  { class_name: "3A LI", last_name: "ROSSI", first_name: "MARIA" },
  { class_name: "3A LI", last_name: "RAI KAUR", first_name: "JASMEEN" },
  { class_name: "3A LI", last_name: "DE LUCA", first_name: "ANDREA" },
  { class_name: "3A LI", last_name: "VERDI", first_name: "ANNA" },
];

describe("unisciSedute", () => {
  it("elenco = presenti di almeno una seduta, con nome ufficiale; * a chi è presente a una sola", () => {
    const u = unisciSedute(["maria rossi", "Andrea De Luca"], ["Rossi Maria", "Verdi Anna"], classe, false);
    expect(u.nomi).toEqual(["DE LUCA ANDREA", "ROSSI MARIA", "VERDI ANNA"]);
    expect(u.asterischi).toEqual(["DE LUCA ANDREA", "VERDI ANNA"]);
  });
  it("assenti di ogni seduta: la classe dell'anagrafica meno i presenti di quella seduta", () => {
    const u = unisciSedute(["Rossi Maria", "De Luca Andrea"], ["Rossi Maria", "Verdi Anna"], classe, false);
    expect(u.assenti[0]).toEqual(["RAI KAUR JASMEEN", "VERDI ANNA"]);
    expect(u.assenti[1]).toEqual(["DE LUCA ANDREA", "RAI KAUR JASMEEN"]);
  });
  it("con tutta la classe in elenco entra anche chi non è mai venuto, senza asterisco", () => {
    const u = unisciSedute(["Rossi Maria"], ["Rossi Maria"], classe, true);
    expect(u.nomi).toHaveLength(4);
    expect(u.asterischi).toEqual([]);
  });
  it("senza anagrafica gli assenti sono solo chi era presente all'altra seduta; i non abbinati restano come scritti", () => {
    const u = unisciSedute(["Neri Elio", "Bruni Gino"], ["Neri Elio"], [], false);
    expect(u.nomi).toEqual(["BRUNI GINO", "NERI ELIO"]);
    expect(u.assenti).toEqual([[], ["BRUNI GINO"]]);
    expect(u.asterischi).toEqual(["BRUNI GINO"]);
    expect(u.nonAbbinati).toEqual(["Neri Elio", "Bruni Gino"]);
  });
  it("una sola seduta (Base): nessun asterisco e assenti solo dall'anagrafica", () => {
    const u = unisciSedute(["Rossi Maria"], null, classe, false);
    expect(u.asterischi).toEqual([]);
    expect(u.assenti[0]).toHaveLength(3);
    expect(u.assenti[1]).toEqual([]);
  });
  it("lo stesso alunno scritto due volte compare una volta sola", () => {
    expect(unisciSedute(["Rossi Maria", "Maria Rossi"], null, classe, false).nomi).toEqual(["ROSSI MARIA"]);
  });
});

describe("registro a due sedute", () => {
  const base = { kind: "specifico" as const, classe: "3A LI", codice: "AB12CD#25-014", data: "19/12/2026", nomi: ["DE LUCA ANDREA", "ROSSI MARIA"] };
  it("asterisco sulle righe indicate, assenti e numero di sedute", () => {
    const d = statoIniziale({ ...base, asterischi: ["ROSSI MARIA"], nSedute: 2, assenti: ["VERDI ANNA", "RAI KAUR JASMEEN"] });
    expect(d.righe.map((r) => !!r.asterisco)).toEqual([false, true]);
    expect(d.nSedute).toBe(2);
    expect(d.assenti).toEqual(["VERDI ANNA", "RAI KAUR JASMEEN"]);
  });
  it("le date entrano solo se confermate: seduta 1 sulle ore 1-4, seduta 2 sulle ore 5-8", () => {
    expect(statoIniziale(base).blocchi.every((b) => b.data === "")).toBe(true);
    const d = statoIniziale({ ...base, dateSedute: ["19/12/2026", "20/12/2026"] });
    expect(d.blocchi.map((b) => b.data)).toEqual([...Array(4).fill("19/12/2026"), ...Array(4).fill("20/12/2026")]);
    expect(d.blocchi.every((b) => b.dalle === "" && b.alle === "")).toBe(true);
  });
  it("Base: una sola data sulle 4 ore", () => {
    const d = statoIniziale({ ...base, kind: "base", dateSedute: ["19/12/2026"] });
    expect(d.nSedute).toBe(1);
    expect(d.blocchi.map((b) => b.data)).toEqual(Array(4).fill("19/12/2026"));
  });
});

describe("date ed etichette", () => {
  it("data della seduta = giorno del primo arrivo, altrimenti creazione della sessione", () => {
    expect(dataSeduta(["2026-12-20T09:10:00", "2026-12-19T13:30:00"], "2026-12-01T08:00:00")).toBe("19/12/2026");
    expect(dataSeduta([], "2026-12-01T08:00:00")).toBe("01/12/2026");
  });
  it("etichette del corso e righe assenti", () => {
    expect(etichettaCorso({ course_kind: "specifico", sitting: 2 })).toBe("Specifico · seduta 2");
    expect(etichettaCorso({ course_kind: "base" })).toBe("Base");
    expect(etichettaCorso({})).toBe("");
    expect(righeAssenti(["A", "B"])).toBe("A\nB");
  });
});
