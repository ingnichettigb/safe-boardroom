import { describe, expect, it } from "vitest";
import { abbinaPresenti, alunniDellaClasse, annoDaNomeFile, annoPredefinito, normalizzaAnno } from "@/features/alunni/anagrafica";
import { aBlocchi, leggiTabella, parseData, perClasse } from "@/features/alunni/importa";
import { validaScheda, type SchedaForm } from "@/features/alunni/scheda";

const HEAD = ["N.", "Scuola", "Classe", "Cognome", "Nome", "Classe", "Codice fiscale", "Luogo di nascita", "Data di nascita", "", "", "Sesso"];
const riga = (n: number, cl: string, cog: string, nome: string, cf: string, luogo: string, data: unknown, sex = "F") =>
  [n, "G. Aselli", cl, cog, nome, cl, cf, luogo, data, "", "", sex];
const CF1 = "RSSMRA10L45D150G";
const CF2 = "BNCLRA10P59A794J";

describe("anno scolastico", () => {
  it("riconosce i formati usuali", () => {
    expect(normalizzaAnno("2026/2027")).toBe("2026/2027");
    expect(normalizzaAnno("2026-2027")).toBe("2026/2027");
    expect(normalizzaAnno("2026/27")).toBe("2026/2027");
    expect(normalizzaAnno("a.s. 26/27")).toBe("2026/2027");
    expect(normalizzaAnno("2026/2028")).toBeNull();
    expect(normalizzaAnno("abc")).toBeNull();
  });
  it("lo legge dal nome del file", () => {
    expect(annoDaNomeFile("2026-2027_Elenco_alunni_classi_Terze.xls")).toBe("2026/2027");
    expect(annoDaNomeFile("elenco.xls")).toBeNull();
  });
  it("da settembre è l'anno che inizia, prima l'anno iniziato l'anno prima", () => {
    expect(annoPredefinito(new Date(2026, 11, 20))).toBe("2026/2027");
    expect(annoPredefinito(new Date(2027, 2, 1))).toBe("2026/2027");
    expect(annoPredefinito(new Date(2026, 8, 1))).toBe("2026/2027");
  });
});

describe("parseData", () => {
  it("accetta gg/mm/aaaa, ISO, celle data e seriali Excel", () => {
    expect(parseData("05/07/2010")).toBe("2010-07-05");
    expect(parseData("5.7.2010")).toBe("2010-07-05");
    expect(parseData("2010-07-05")).toBe("2010-07-05");
    expect(parseData(new Date(2010, 6, 5))).toBe("2010-07-05");
    expect(parseData(new Date(Date.UTC(2010, 6, 5)))).toBe("2010-07-05");
    expect(parseData(40364)).toBe("2010-07-05");
  });
  it("rifiuta date impossibili", () => {
    expect(parseData("31/02/2010")).toBeNull();
    expect(parseData("xx")).toBeNull();
  });
});

describe("leggiTabella", () => {
  const rows = [
    ["Elenco alunni"],
    HEAD,
    riga(1, "3A LI", "ROSSI", "MARIA", CF1, "CREMONA", "05/07/2010"),
    [],
    riga(2, "3A LI", "RAI KAUR", "JASMEEN", CF2, "FIORENZUOLA D'ARDA", "01/10/2010"),
    ["", "", "", "", "", "", "", "", "", "", "", ""],
    riga(3, "3B LS", "BIANCHI", "LUCA", CF1, "CREMONA", "06/03/2010", "M"),
  ];
  it("trova l'intestazione, salta le righe vuote e unisce la classe doppia", () => {
    const r = leggiTabella(rows);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.errori).toEqual([]);
    expect(r.righeLette).toBe(3);
    expect(r.alunni[1]).toMatchObject({ last_name: "RAI KAUR", birth_place: "FIORENZUOLA D'ARDA", birth_date: "2010-10-01", class_name: "3A LI" });
  });
  it("un codice fiscale ripetuto resta una volta sola (vale l'ultima riga) e viene contato", () => {
    const r = leggiTabella(rows);
    if (!r.ok) throw new Error("atteso ok");
    expect(r.doppioni).toBe(1);
    expect(r.alunni).toHaveLength(2);
    expect(r.alunni.find((a) => a.fiscal_code === CF1)?.last_name).toBe("BIANCHI");
  });
  it("segnala le righe sbagliate con il numero di riga del foglio", () => {
    const r = leggiTabella([HEAD, riga(1, "3A LI", "ROSSI", "MARIA", "CORTO", "CREMONA", "05/07/2010"), riga(2, "", "VERDI", "ANNA", CF2, "", "99/99/2010"), riga(3, "3A LI", "NERI", "ELIO", CF2.toLowerCase(), "", "")]);
    if (!r.ok) throw new Error("atteso ok");
    expect(r.errori.map((e) => e.riga)).toEqual([2, 3]);
    expect(r.errori[1]?.motivo).toContain("manca la classe");
    expect(r.errori[1]?.motivo).toContain("data di nascita non valida");
    expect(r.alunni).toHaveLength(1);
    expect(r.alunni[0]).toMatchObject({ fiscal_code: CF2, birth_date: null, birth_place: null });
  });
  it("riconosce intestazioni alternative e la colonna anno scolastico", () => {
    const r = leggiTabella([["Cognome", "Nome", "Classe", "CF", "Nato a", "Nato il", "Anno scolastico"], ["ROSSI", "MARIA", "3A", CF1, "CREMONA", "05/07/2010", "2026-27"]]);
    if (!r.ok) throw new Error("atteso ok");
    expect(r.annoNelFile).toBe("2026/2027");
    expect(r.alunni[0]).toMatchObject({ birth_place: "CREMONA", birth_date: "2010-07-05" });
  });
  it("più anni nello stesso file: rifiuta", () => {
    const r = leggiTabella([["Cognome", "Nome", "Classe", "CF", "Anno scolastico"], ["A", "B", "3A", CF1, "2025/2026"], ["C", "D", "3A", CF2, "2026/2027"]]);
    expect(r.ok).toBe(false);
  });
  it("senza colonne riconoscibili dà un messaggio chiaro", () => {
    const r = leggiTabella([["Riepilogo"], ["Nome:", "Elenco"]]);
    expect(r).toMatchObject({ ok: false });
  });
  it("conta per classe e divide in blocchi da 500", () => {
    const r = leggiTabella(rows);
    if (!r.ok) throw new Error("atteso ok");
    expect(perClasse(r.alunni)).toEqual([{ classe: "3A LI", n: 1 }, { classe: "3B LS", n: 1 }]);
    expect(aBlocchi(Array.from({ length: 1001 }, (_, i) => i)).map((b) => b.length)).toEqual([500, 500, 1]);
  });
});

describe("abbinaPresenti", () => {
  const classe = [
    { class_name: "3A LI", last_name: "ROSSI", first_name: "MARIA" },
    { class_name: "3A LI", last_name: "RAI KAUR", first_name: "JASMEEN" },
    { class_name: "3A LI", last_name: "DE LUCA", first_name: "ANDREA" },
  ];
  it("trova la classe senza badare a maiuscole, spazi e accenti", () => {
    expect(alunniDellaClasse([...classe, { class_name: "3B LS", last_name: "X", first_name: "Y" }], "3a  li")).toHaveLength(3);
    expect(alunniDellaClasse(classe, "")).toEqual([]);
  });
  it("il presente prende il nome ufficiale, in qualunque ordine, e i non trovati restano come scritti", () => {
    const r = abbinaPresenti(["maria rossi", "Kaur Jasmeen", "Neri Elio"], classe, false);
    expect(r.nomi).toEqual(["KAUR JASMEEN", "NERI ELIO", "ROSSI MARIA"]);
    expect(r.abbinati).toBe(1);
    expect(r.nonAbbinati).toEqual(["Kaur Jasmeen", "Neri Elio"]);
  });
  it("con tutta la classe aggiunge anche gli assenti, in ordine alfabetico, senza doppioni", () => {
    const r = abbinaPresenti(["Rossi Maria", "Maria Rossi"], classe, true);
    expect(r.nomi).toEqual(["DE LUCA ANDREA", "RAI KAUR JASMEEN", "ROSSI MARIA"]);
    expect(r.assenti).toBe(2);
  });
});


describe("validaScheda", () => {
  const ok: SchedaForm = { school_year: "2026-27", class_name: " 3A  LI ", last_name: " Rossi ", first_name: "Maria", fiscal_code: " rssmra10l45d150g ", birth_place: " Cremona ", birth_date: "2010-07-05", sex: "F" };
  it("pulisce i campi e porta anno e codice fiscale al formato del database", () => {
    const v = validaScheda(ok);
    expect(v).toMatchObject({ ok: true, anno: "2026/2027" });
    if (!v.ok) return;
    expect(v.riga).toMatchObject({ class_name: "3A LI", last_name: "Rossi", fiscal_code: "RSSMRA10L45D150G", birth_place: "Cremona", birth_date: "2010-07-05", sex: "F" });
  });
  it("data, luogo e sesso sono facoltativi", () => {
    const v = validaScheda({ ...ok, birth_date: "", birth_place: "", sex: "" });
    expect(v.ok && v.riga).toMatchObject({ birth_date: null, birth_place: null, sex: null });
  });
  it("segnala ogni campo sbagliato", () => {
    const v = validaScheda({ ...ok, school_year: "2026", class_name: "", last_name: "", fiscal_code: "ABC", birth_date: "31/02/2010" });
    expect(v.ok).toBe(false);
    if (v.ok) return;
    expect(Object.keys(v.errori).sort()).toEqual(["birth_date", "class_name", "fiscal_code", "last_name", "school_year"]);
  });
});
