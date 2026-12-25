/* ==========================================================================
 * Titolo:         calendario.test.ts
 * Revisione:      01
 * Data revisione: 25/12/2026
 * Percorso:       src/test/calendario.test.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Agenda (fase 3): test di .ics, fuso, identificativi, link Google e mese.
 * ========================================================================== */
import { describe, expect, it } from "vitest";
import { costruisciIncontri, type SessioneAgenda } from "@/features/agenda/agenda";
import {
  creaIcs,
  linkGoogle,
  settimaneDelMese,
  spostaMese,
  utcDaRoma,
} from "@/features/agenda/calendario";

const incontro = (extra: Partial<SessioneAgenda> = {}) =>
  costruisciIncontri(
    [
      {
        id: "s1",
        code: "ABCDEF",
        class_name: "4C; LI",
        course_code: "25-014",
        course_kind: "base",
        sitting: 1,
        planned_dates: ["2027-01-12"],
        planned_times: ["08:00-12:00"],
        planned_rooms: ["Aula Magna, piano 1"],
        ...extra,
      } as SessioneAgenda,
    ],
    [],
    "2026-12-25",
  )[0]!;

const unite = (ics: string) => ics.replace(/\r\n /g, "");

describe("fuso di Roma", () => {
  it("ora solare: un'ora avanti", () =>
    expect(utcDaRoma("2027-01-12", "08:00")).toBe("20270112T070000Z"));
  it("ora legale: due ore avanti", () =>
    expect(utcDaRoma("2027-07-12", "08:00")).toBe("20270712T060000Z"));
  it("il giorno del cambio", () => {
    expect(utcDaRoma("2027-03-28", "01:00")).toBe("20270328T000000Z");
    expect(utcDaRoma("2027-03-28", "09:00")).toBe("20270328T070000Z");
    expect(utcDaRoma("2027-10-31", "09:00")).toBe("20271031T080000Z");
  });
});

describe(".ics", () => {
  const ics = unite(creaIcs([incontro()], new Date("2026-12-25T10:00:00Z")));
  it("contiene titolo, aula e codice con i caratteri protetti", () => {
    expect(ics).toContain("SUMMARY:Base · 4C\\; LI\r\n");
    expect(ics).toContain("LOCATION:Aula Magna\\, piano 1\r\n");
    expect(ics).toContain("DESCRIPTION:Codice corso: 25-014\\nSessione: ABCDEF\r\n");
    expect(ics).toContain("DTSTART:20270112T070000Z\r\nDTEND:20270112T110000Z");
  });
  it("l'identificativo non cambia se cambiano data e orario", () => {
    const uid = (x: string) => x.match(/UID:.*/)![0];
    const spostato = creaIcs([incontro({ planned_dates: ["2027-02-01"], planned_times: null })]);
    expect(uid(unite(spostato))).toBe(uid(ics));
  });
  it("senza orario: giorno intero", () => {
    const x = creaIcs([incontro({ planned_dates: ["2026-12-31"], planned_times: null })]);
    expect(x).toContain("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101");
  });
  it("senza data nessun evento", () =>
    expect(creaIcs([incontro({ planned_dates: null })])).not.toContain("VEVENT"));
  it("nessuna riga supera 75 byte", () => {
    const x = creaIcs([incontro({ planned_rooms: ["à".repeat(100)] })]);
    for (const riga of x.split("\r\n")) {
      expect(new TextEncoder().encode(riga).length).toBeLessThanOrEqual(75);
    }
  });
});

describe("Google Calendar", () => {
  it("link con orario locale e fuso", () => {
    const q = new URL(linkGoogle(incontro())!).searchParams;
    expect(q.get("dates")).toBe("20270112T080000/20270112T120000");
    expect(q.get("ctz")).toBe("Europe/Rome");
    expect(q.get("location")).toBe("Aula Magna, piano 1");
  });
  it("senza orario o senza data nessun link", () => {
    expect(linkGoogle(incontro({ planned_times: null }))).toBeNull();
    expect(linkGoogle(incontro({ planned_dates: null }))).toBeNull();
  });
});

describe("mese", () => {
  it("parte da lunedì", () => {
    const [prima] = settimaneDelMese("2027-01");
    expect(prima).toEqual([null, null, null, null, "2027-01-01", "2027-01-02", "2027-01-03"]);
  });
  it("si sposta tra gli anni", () => {
    expect(spostaMese("2026-12", 1)).toBe("2027-01");
    expect(spostaMese("2027-01", -1)).toBe("2026-12");
  });
});
