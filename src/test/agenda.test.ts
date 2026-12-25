/* ==========================================================================
 * Titolo:         agenda.test.ts
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/test/agenda.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Agenda (fase 2): test di raggruppamento, regole, cestino, sovrapposizioni e lettura a blocchi.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import {
  costruisciIncontri,
  dataProposta,
  giornoRoma,
  gruppoDi,
  type SessioneAgenda,
} from "@/features/agenda/agenda";
import { leggiABlocchi } from "@/features/agenda/use-agenda";

const OGGI = "2026-12-24";
const s = (id: string, extra: Partial<SessioneAgenda> = {}) =>
  ({
    id,
    code: id,
    title: null,
    class_name: id,
    course_code: "C",
    course_kind: "base",
    sitting: 1,
    deleted_at: null,
    held_date: null,
    planned_dates: null,
    planned_times: null,
    ...extra,
  }) as SessioneAgenda;
const specifico = (id: string, extra: Partial<SessioneAgenda> = {}) =>
  s(id, { course_kind: "specifico", ...extra });

describe("regole dei gruppi, in ordine", () => {
  const g = (svoltoIl: string, presenze: boolean, prevista: string) =>
    gruppoDi({ svoltoIl, presenze, prevista, oggi: OGGI });
  it("data «svolto il»", () =>
    expect(g("2026-12-01", false, "2027-01-10")).toEqual({
      gruppo: "svolti",
      daVerificare: false,
    }));
  it("presenze con data futura", () =>
    expect(g("", true, "2027-01-10")).toEqual({ gruppo: "prossimi", daVerificare: true }));
  it("presenze", () => {
    expect(g("", true, OGGI).gruppo).toBe("svolti");
    expect(g("", true, "").gruppo).toBe("svolti");
  });
  it("senza data", () => expect(g("", false, "").gruppo).toBe("pianificare"));
  it("da oggi in poi", () => expect(g("", false, OGGI).gruppo).toBe("prossimi"));
  it("data passata", () => expect(g("", false, "2026-12-23").gruppo).toBe("confermare"));
});

describe("raggruppamento delle sedute", () => {
  it("un corso a due sedute dà due incontri anche se la seconda non esiste", () => {
    const [a, b] = costruisciIncontri(
      [specifico("A", { planned_dates: ["2027-01-10", "2027-01-17"] })],
      [],
      OGGI,
    );
    expect([a!.seduta, a!.stato, a!.data]).toEqual([1, "creata", "2027-01-10"]);
    expect([b!.seduta, b!.stato, b!.data, b!.sessione]).toEqual([
      2,
      "non-creata",
      "2027-01-17",
      null,
    ]);
  });
  it("la seconda seduta esistente si unisce alla prima", () => {
    const r = costruisciIncontri(
      [specifico("A"), specifico("B", { sitting: 2, first_session_id: "A" })],
      [],
      OGGI,
    );
    expect(r.map((i) => [i.corsoId, i.seduta, i.stato])).toEqual([
      ["A", 1, "creata"],
      ["A", 2, "creata"],
    ]);
  });
  it("le presenze mettono la seduta tra gli svolti con il giorno italiano", () => {
    const [a] = costruisciIncontri(
      [s("A")],
      [{ session_id: "A", created_at: "2026-12-20T23:30:00Z" }],
      OGGI,
    );
    expect([a!.gruppo, a!.data]).toEqual(["svolti", "2026-12-21"]);
  });
});

describe("cestino", () => {
  const B = (deleted: boolean) =>
    specifico("B", {
      sitting: 2,
      first_session_id: "A",
      deleted_at: deleted ? "2026-12-01" : null,
    });
  it("un corso tutto cestinato non compare", () =>
    expect(costruisciIncontri([s("A", { deleted_at: "2026-12-01" })], [], OGGI)).toEqual([]));
  it("la seduta successiva cestinata resta, senza sessione", () => {
    const r = costruisciIncontri([specifico("A"), B(true)], [], OGGI);
    expect(r[1]).toMatchObject({ seduta: 2, stato: "cestino", sessione: null, mancanti: [] });
  });
  it("con la prima cestinata resta solo la seconda", () => {
    const r = costruisciIncontri(
      [specifico("A", { deleted_at: "2026-12-01" }), B(false)],
      [],
      OGGI,
    );
    expect(r.map((i) => [i.seduta, i.prima])).toEqual([[2, null]]);
  });
});

describe("avvisi", () => {
  const il = (id: string, orario: string, aula?: string) =>
    s(id, {
      planned_dates: ["2027-01-10"],
      planned_times: [orario],
      ...(aula === undefined ? {} : { planned_rooms: [aula] }),
    });
  it("sovrapposizione, con la stessa aula senza badare alle maiuscole", () => {
    const r = costruisciIncontri(
      [il("A", "08:00-10:00", "Aula Magna"), il("B", "09:00-11:00", "aula magna")],
      [],
      OGGI,
    );
    expect(r.map((i) => i.sovrapposizioni[0]?.stessaAula)).toEqual([true, true]);
  });
  it("aule diverse", () =>
    expect(
      costruisciIncontri([il("A", "08:00-10:00", "1"), il("B", "09:00-11:00", "2")], [], OGGI)[0]!
        .sovrapposizioni,
    ).toEqual([{ con: "B · C", stessaAula: false }]));
  it("fine e inizio alla stessa ora non si sovrappongono", () =>
    expect(
      costruisciIncontri([il("A", "08:00-10:00"), il("B", "10:00-12:00")], [], OGGI).flatMap(
        (i) => i.sovrapposizioni,
      ),
    ).toEqual([]));
  it("senza orario nessuna sovrapposizione", () =>
    expect(
      costruisciIncontri([il("A", ""), il("B", "09:00-11:00")], [], OGGI).flatMap(
        (i) => i.sovrapposizioni,
      ),
    ).toEqual([]));
  it("dati mancanti", () =>
    expect(costruisciIncontri([s("A", { planned_rooms: null })], [], OGGI)[0]!.mancanti).toEqual([
      "data",
      "orario",
      "aula",
    ]));
  it("senza la colonna della fase 1 non segnala l'aula", () =>
    expect(costruisciIncontri([s("A")], [], OGGI)[0]!.mancanti).toEqual(["data", "orario"]));
});

describe("date e lettura", () => {
  it("oggi è quello di Roma", () =>
    expect(giornoRoma(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01"));
  it("la data proposta non è mai futura", () => {
    expect(dataProposta("2027-01-10", OGGI)).toBe(OGGI);
    expect(dataProposta("2026-12-01", OGGI)).toBe("2026-12-01");
    expect(dataProposta("", OGGI)).toBe(OGGI);
  });
  it("legge tutti i blocchi, anche se più piccoli di quelli chiesti", async () => {
    const righe = Array.from({ length: 250 }, (_, i) => i);
    expect(
      await leggiABlocchi<number>(async (da) => ({ data: righe.slice(da, da + 100), error: null })),
    ).toHaveLength(250);
  });
});
