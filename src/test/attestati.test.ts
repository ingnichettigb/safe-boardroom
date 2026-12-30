/* File: src/test/attestati.test.ts | Progetto: SafeBoard | Data: 30/12/2026 | Scopo: regole degli attestati */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  argomentiSvolti,
  genere,
  monteOre,
  nomeFileSingolo,
  nomeFileTutti,
  oreCorso,
  perFinestra,
  progressivo,
  ruolo,
  sessoAttestato,
  sessoDiscorde,
  sottotitoloAttestato,
  voci,
  type Consegna,
  type SchedaAttestato,
} from "@/features/attestati/dati";
import { PaginaAttestato, type CorsoAttestato } from "@/features/attestati/PaginaAttestato";
import { nuovaEmissione } from "@/features/attestati/emissione";
import { collegaConsegne } from "@/features/attestati/use-attestati";
import type { RigaReg } from "@/features/registro/ordine";
import type { CorsoKind } from "@/features/registro/corsi";

const scheda = (cf: string, extra: Partial<SchedaAttestato> = {}): SchedaAttestato => ({
  id: cf,
  class_name: "3C LI",
  last_name: "Rossi",
  first_name: cf,
  fiscal_code: cf,
  birth_place: "Cremona",
  birth_date: "2010-02-07",
  sex: "F",
  ...extra,
});
const riga = (cf: string): RigaReg => ({
  key: cf,
  cf,
  nome: `ROSSI ${cf}`,
  classe: null,
  iscritto: true,
  giorno: 0,
});
const consegna = (cf: string, score = 30): Consegna => ({
  cf,
  score,
  domande: 30,
  submitted_at: "2026-12-17T10:00:00Z",
});
const presente = { esito: "presente" as const, frequentate: 4 };

const elenco = (
  esiti: Parameters<typeof voci>[0]["esiti"],
  cf: string[],
  extra: Partial<Parameters<typeof voci>[0]> = {},
) =>
  voci({
    righe: cf.map(riga),
    esiti,
    omonimi: [],
    anagrafica: cf.map((c) => scheda(c)),
    classeCorso: "3C LI",
    consegne: cf.map((c) => consegna(c)),
    ...extra,
  });

describe("idoneità", () => {
  it("presente, test consegnato e anagrafica completa", () =>
    expect(elenco([presente], ["A"])[0]!.idoneo).toBe(true));
  it.each([
    [{ esito: "assente" as const, frequentate: 0 }, "Assente"],
    [{ esito: "da_decidere" as const, frequentate: 2 }, "Oltre il 10% di assenze (da decidere)"],
    [{ esito: "parziale" as const, frequentate: 2 }, "Frequenza parziale"],
    [{ esito: "presente" as const, frequentate: 0 }, "Nessuna presenza registrata"],
  ])("esclude %o", (e, motivo) => {
    const v = elenco([e], ["A"])[0]!;
    expect(v.idoneo).toBe(false);
    expect(v.motivi).toContain(motivo);
  });
  it("test mancante", () =>
    expect(elenco([presente], ["A"], { consegne: [] })[0]!.motivi).toEqual([
      "Test non consegnato",
    ]));
  it("dati incompleti con l'elenco dei campi", () =>
    expect(
      elenco([presente], ["A"], { anagrafica: [scheda("A", { birth_place: null })] })[0]!.motivi,
    ).toEqual(["Dati anagrafici incompleti: Luogo di nascita"]));
  it("sotto il 70%: escluso finché non è promosso dopo interrogazione", () => {
    const v = elenco([presente], ["A"], { consegne: [consegna("A", 10)] })[0]!;
    expect(v.idoneo).toBe(false);
    expect(v.motivi).toEqual(["Test sotto il 70%: da interrogare"]);
  });
  it("collega test e identità per seduta e partecipante", () => {
    const s = {
      session_id: "s",
      participant_token: "t",
      student_name: "X",
      submitted_at: "2026-01-01T00:00:00Z",
      score: 1,
      correct: [true],
    };
    expect(
      collegaConsegne([s], [{ session_id: "s", participant_token: "t", fiscal_code: "A" }])
        .consegne[0]!.cf,
    ).toBe("A");
    expect(
      collegaConsegne([s], [{ session_id: "altra", participant_token: "t", fiscal_code: "A" }])
        .nonCollegate,
    ).toEqual(["X"]);
  });
});

describe("posizione e ordine", () => {
  const v = elenco(
    [{ esito: "da_decidere", frequentate: 2 }, { esito: "assente", frequentate: 0 }, presente],
    ["A", "B", "C"],
  );
  it("conta tutti gli iscritti", () =>
    expect(progressivo("26_FGLB04_S13", v[2]!.posizione, v[2]!.totale)).toBe("26_FGLB04_S13_3-3"));
  it("mette in coda i casi da definire", () =>
    expect(perFinestra(v).map((x) => x.posizione)).toEqual([2, 3, 1]));
});

it.each([
  ["26_FGLB04_S1", "base", 4],
  ["26_FSLP04_S1", "specifico_4h", 4],
  ["26_FSLPI04_S1", "specifico_4h", 4],
  ["26_FSLP08_S1", "specifico", 8],
  ["26_FSLP12_S1", "specifico", 12],
  ["26_FAL006_S1", "aggiornamento_specifico", 6],
  ["26_FEQ002_S1", "evacuazione", 2],
  ["26_FLP012_S1", "preposti", 12],
  ["26_FLAP06_S1", "aggiornamento_preposti", 6],
  ["ABC#1", "specifico", 8],
] as const)("ore di %s", (codice, kind, ore) => expect(oreCorso(codice, kind).ore).toBe(ore));

it.each([
  "base",
  "specifico",
  "evacuazione",
  "preposti",
  "aggiornamento_specifico",
  "aggiornamento_preposti",
] as CorsoKind[])("sottotitolo e ruolo: %s", (kind) => {
  expect(sottotitoloAttestato(kind)).toBeTruthy();
  expect(ruolo(kind, "3C LI")).toBe(kind.includes("preposti") ? "Preposto" : "Lavoratore-studente");
});

it("docenti e ATA sono lavoratori", () => expect(ruolo("specifico", "doc")).toBe("Lavoratore"));
it("genere", () => {
  expect(genere("M")).toEqual({ sig: "il Sig.", nato: "nato a" });
  expect(genere("F")).toEqual({ sig: "la Sig.ra", nato: "nata a" });
  expect(genere(null)).toEqual({ sig: "Sig./Sig.ra", nato: "nato/a a" });
});
it("solo gli argomenti spuntati", () =>
  expect(
    argomentiSvolti(
      [
        { n: 1, testo: "uno" },
        { n: 2, testo: "due" },
      ],
      [{ data: "", dalle: "", alle: "", lezioni: [], argomenti: [2], test: false }],
    ),
  ).toEqual(["due"]));

const c = { kind: "base" as const, anno: "2026", classe: "3C LI", codice: "26_FGLB04_S13" };
it("nomi file", () => {
  expect(nomeFileSingolo(c, { nome: "D'ALÒ ANNA", posizione: 1, totale: 22 })).toBe(
    "06_Generale_BASE_2026_DALO_ANNA_3C_LI_26_FGLB04_S13_1-22",
  );
  expect(nomeFileTutti(c)).toBe("06_Generale_BASE_2026_3C_LI_26_FGLB04_S13_ATTESTATI");
});

it("due pagine con testo di validità e nome file a piè di pagina", () => {
  const corso: CorsoAttestato = {
    kind: "base",
    codice: c.codice,
    titoloCorso: "CORSO",
    ore: monteOre(4),
    periodo: "17/12/2026",
    emessoIl: "26/12/2026",
    modalita: "in presenza",
    ateco: "ATECO",
    organizzatore: "Liceo",
    sede: "Via",
    docente: "Doc",
    datore: "DS",
    luogo: "Cremona",
    intestazione: "x.png",
    argomenti: ["rischio"],
  };
  const html = renderToStaticMarkup(
    createElement(PaginaAttestato, { corso, voce: elenco([presente], ["A"])[0]!, file: "nome" }),
  );
  expect(html.match(/data-pagina/g)).toHaveLength(2);
  expect(html).toContain("17/04/2025");
  expect(html).not.toContain("21 dicembre 2011");
  expect(html.match(/nome\.pdf/g)).toHaveLength(2);
  expect(html).toContain("04/04");
});

describe("ruolo dalla qualifica in anagrafica", () => {
  const corso = { kind: "base" } as CorsoAttestato;
  const emetti = (class_name: string, classeRiga: string | null = null) => {
    const v = voci({
      righe: [{ ...riga("A"), classe: classeRiga }],
      esiti: [presente],
      omonimi: [],
      anagrafica: [scheda("A", { class_name })],
      classeCorso: "3C LI",
      consegne: [],
    })[0]!;
    return nuovaEmissione(corso, v, "27/12/2026", "")[1].voce;
  };
  it.each(["DOC", "DOCENTE", "ATA", "AA", "AT", "DSGA", "CS", "A027", "B012"])(
    "%s in un corso di classe è Lavoratore",
    (q) => {
      const e = emetti(q);
      expect(e.ruolo).toBe("Lavoratore");
      expect(e.classe).not.toBe("3C LI");
    },
  );
  it("la qualifica vince sulla classe della riga", () =>
    expect(emetti("DOC", "3C LI").ruolo).toBe("Lavoratore"));
  it("senza classe è Lavoratore", () => expect(emetti("").ruolo).toBe("Lavoratore"));
  it("l'alunno resta Lavoratore-studente", () =>
    expect(emetti("3C LI").ruolo).toBe("Lavoratore-studente"));
});

describe("sesso dal codice fiscale", () => {
  // Codici inventati: conta solo il giorno di nascita.
  const donna = scheda("AAABBB10L45D150X", { sex: "M" });
  it("il codice fiscale vince sull'anagrafica", () => {
    expect(sessoAttestato(donna)).toBe("F");
    expect(sessoDiscorde(donna)).toBe(true);
    expect(sessoAttestato(scheda("AAABBB10L05D150X", { sex: null }))).toBe("M");
  });
  it("riconosce l'omocodia", () =>
    expect(sessoAttestato(scheda("AAABBB10LQRD150X", { sex: null }))).toBe("F"));
  it("codice non leggibile: vale l'anagrafica", () => {
    expect(sessoAttestato(scheda("ABC", { sex: "M" }))).toBe("M");
    expect(sessoDiscorde(scheda("ABC", { sex: "M" }))).toBe(false);
  });
  it("stampa la Sig.ra anche se l'anagrafica dice M", () => {
    const corso = { kind: "base", codice: "X_S1", argomenti: [] } as unknown as CorsoAttestato;
    const voce = { ...elenco([presente], ["A"])[0]!, scheda: donna };
    const html = renderToStaticMarkup(createElement(PaginaAttestato, { corso, voce, file: "n" }));
    expect(html).toContain("la Sig.ra");
    expect(html).toContain("nata a");
  });
});
