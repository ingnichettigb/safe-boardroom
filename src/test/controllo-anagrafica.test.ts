/* ==========================================================================
 * Titolo:         controllo-anagrafica.test.ts
 * Revisione:      03
 * Data revisione: 24/12/2026
 * Percorso:       src/test/controllo-anagrafica.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Prove per classe completa e omonimi di classi diverse.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import { validaScheda } from "@/features/alunni/scheda";
import { conAnagrafica, controlla, righeUfficiali, riservaClasse, type SchedaAnagrafica } from "@/features/registro/controllo";
import { ordinaRegistro, valuta, type Presenza, type Salvato } from "@/features/registro/ordine";

const scheda = (n: number, last_name: string, first_name: string, class_name = "3A LS", extra: Partial<SchedaAnagrafica> = {}): SchedaAnagrafica =>
  ({ id: String(n), class_name, last_name, first_name, fiscal_code: `ABCDEF00A00A00${n}${n}`, birth_place: "Cremona", birth_date: "2008-01-01", ...extra });
const p = (student_name: string, student_class?: string): Presenza => ({ student_name, student_class: student_class ?? null });

function registro(anagrafica: SchedaAnagrafica[], giorno: Presenza[], s: Salvato = {}, classe = "classe di prova 123", tutta = false) {
  const dati = conAnagrafica(tutta ? riservaClasse(anagrafica, classe) : [], [giorno], anagrafica, classe);
  const righe = righeUfficiali(ordinaRegistro(dati.iscritti, dati.presenze, s).righe, anagrafica, classe);
  return { righe, ...valuta(righe, [giorno], 1, 4, s), problemi: controlla(righe, anagrafica, classe) };
}

describe("controllo anagrafica", () => {
  it("classe di prova: trova in un'altra classe e usa il nome dell'elenco", () => {
    const r = registro([scheda(1, "Rossi", "Mario")], [p("MARIO ROSSI")]);
    expect(r.righe.map((x) => x.nome)).toEqual(["ROSSI MARIO"]);
    expect(r.righe[0]!.cf).toBe("ABCDEF00A00A0011");
    expect(r.problemi).toEqual([]);
    expect(r.esiti[0]!.esito).toBe("presente");
  });
  it("segnala dati mancanti e persone assenti dall'anagrafica", () => {
    const r = registro([scheda(1, "Rossi", "Mario", "3A LS", { birth_place: null })], [p("ROSSI MARIO"), p("NERI ELIO")]);
    expect(r.problemi.map((x) => x.testo).sort()).toEqual(["Manca: Luogo di nascita", "Non in anagrafica"]);
  });
  const due = [scheda(1, "Rossi", "Mario"), scheda(2, "Rossi", "Mario")];
  it("due omonimi, una presenza: nessuno in automatico, poi uno solo", () => {
    const prima = registro(due, [p("ROSSI MARIO", "3A LS")], {}, "3A LS");
    expect(prima.righe).toHaveLength(2);
    expect(prima.esiti.map((e) => e.frequentate)).toEqual([0, 0]);
    expect(prima.omonimiAperti).toHaveLength(1);
    const dopo = registro(due, [p("ROSSI MARIO", "3A LS")], { ore: { [prima.righe[0]!.key]: { 0: [true, true, true, true] } } }, "3A LS");
    expect(dopo.esiti.map((e) => e.frequentate)).toEqual([4, 0]);
    expect(dopo.omonimiAperti).toEqual([]);
  });
  it("due omonimi, due presenze: entrambi presenti", () => {
    const r = registro(due, [p("ROSSI MARIO"), p("Mario Rossi")], {}, "3A LS");
    expect(r.esiti.map((e) => e.esito)).toEqual(["presente", "presente"]);
    expect(r.omonimiAperti).toEqual([]);
  });
  it("tutta la classe: le spunte salvate con la chiave-nome restano valide", () => {
    const r = registro([scheda(1, "Rossi", "Mario")], [], { ore: { "mario rossi": { 0: [true, true, true, true] } } }, "3A LS", true);
    expect(r.esiti[0]!.frequentate).toBe(4);
  });
  it("nome corretto in anagrafica: la presenza col nome del Partecipante resta valida", () => {
    const giorno = [p("ROSI MARIO")];
    const elenco = [{ cf: "ABCDEF00A00A0011", nome: "ROSI MARIO", classe: "3A LS" }];
    const dati = conAnagrafica(elenco, [giorno], [scheda(1, "Rossi", "Mario")], "3A LS");
    const { righe } = ordinaRegistro(dati.iscritti, dati.presenze, {});
    expect(righe.map((x) => x.nome)).toEqual(["ROSSI MARIO"]);
    expect(valuta(righe, [giorno], 1, 4, {}).esiti[0]!.esito).toBe("presente");
  });
  it("omonimo scelto in Regia: presente solo lui", () => {
    const scelto: Presenza = { student_name: "ROSSI MARIO", student_class: "3A LS", cf: due[1]!.fiscal_code };
    const r = registro(due, [scelto], {}, "3A LS");
    expect(r.righe.map((x, i) => [x.cf, r.esiti[i]!.frequentate])).toEqual([[due[1]!.fiscal_code, 4]]);
    expect(r.omonimiAperti).toEqual([]);
  });
  it("omonimo scelto diverso da quello nei Partecipanti: non passa all'altro", () => {
    const giorno: Presenza[] = [{ student_name: "ROSSI MARIO", cf: due[1]!.fiscal_code }];
    const dati = conAnagrafica([{ cf: due[0]!.fiscal_code, nome: "ROSSI MARIO", classe: "3A LS" }], [giorno], due, "3A LS");
    const righe = righeUfficiali(ordinaRegistro(dati.iscritti, dati.presenze, {}).righe, due, "3A LS");
    const esiti = valuta(righe, [giorno], 1, 4, {}).esiti;
    expect(Object.fromEntries(righe.map((x, i) => [x.cf, esiti[i]!.frequentate]))).toEqual({ [due[0]!.fiscal_code]: 0, [due[1]!.fiscal_code]: 4 });
  });
  it("classe intera trovata e completa: nessun avviso", () => {
    const r = registro([scheda(1, "Rossi", "Mario"), scheda(2, "Neri", "Elio")], [p("ROSSI MARIO", "3A LS")], {}, "3A LS", true);
    expect(r.righe.map((x) => x.nome)).toEqual(["NERI ELIO", "ROSSI MARIO"]);
    expect(r.problemi).toEqual([]);
  });
  const diverse = [scheda(1, "Rossi", "Mario", "3A LS"), scheda(2, "Rossi", "Mario", "4B LI")];
  it("omonimi di classi diverse: vale la classe scritta dall'alunno", () => {
    const r = registro(diverse, [p("ROSSI MARIO", "4B LI")]);
    expect(r.righe.map((x) => x.cf)).toEqual([diverse[1]!.fiscal_code]);
  });
  it("omonimi di classi diverse senza classe: nessuna scelta silenziosa", () => {
    const r = registro(diverse, [p("ROSSI MARIO")]);
    expect(r.righe).toHaveLength(2);
    expect(r.esiti.map((e) => e.frequentate)).toEqual([0, 0]);
    expect(r.omonimiAperti).toHaveLength(1);
  });
  it("la scheda a mano richiede luogo e data, l'importazione no", () => {
    const f = { school_year: "2026/2027", class_name: "3A LS", last_name: "Rossi", first_name: "Mario", fiscal_code: "ABCDEF00A00A0011", birth_place: "", birth_date: "", sex: "" as const };
    expect(validaScheda(f).ok).toBe(true);
    expect(validaScheda(f, { nascitaObbligatoria: true }).ok).toBe(false);
  });
});
