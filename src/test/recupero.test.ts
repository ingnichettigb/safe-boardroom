import { describe, expect, it } from "vitest";
import { costruisciIncontri, type SessioneAgenda } from "@/features/agenda/agenda";
import {
  cambiaData,
  corsiDiRecupero,
  dataAssenze,
  scritto,
} from "@/features/presenze/predisposizione/recupero/recupero";
import { bozzaAssenti } from "@/lib/email-assenti";

const s = (id: string, data: string, kind = "base") =>
  ({
    id,
    code: id,
    title: null,
    class_name: id,
    course_code: "C1",
    course_kind: kind,
    sitting: 1,
    planned_dates: [data],
    planned_times: ["14:00-16:00"],
    created_at: "2026-09-01T00:00:00Z",
    deleted_at: null,
  }) as unknown as SessioneAgenda;
const oggi = "2026-12-29";
const corsi = corsiDiRecupero(
  costruisciIncontri(
    [
      s("mio", "2027-01-05"),
      s("A", "2027-01-11"),
      s("B", "2027-01-18"),
      s("C", "2027-01-25"),
      s("vecchio", "2026-12-01"),
      s("altro", "2027-01-12", "preposti"),
    ],
    [],
    oggi,
  ),
  { id: "mio", course_kind: "base", sitting: 1 },
  oggi,
);
const bozza = bozzaAssenti(
  { code: "X", title: "3B CORSO BASE ASELLI", class_name: "3B CORSO BASE" },
  [{ last_name: "Rossi", first_name: "Ada", class_name: "3B" }],
  new Date(2026, 11, 27),
).text;

describe("recupero assenti", () => {
  it("propone solo corsi futuri dello stesso tipo, escluso il proprio", () => {
    expect(corsi.map((i) => i.corsoId)).toEqual(["A", "B", "C"]);
  });
  it("scrive fino a due date, le toglie e le rinumera", () => {
    const [a, b, c] = corsi as [(typeof corsi)[0], (typeof corsi)[0], (typeof corsi)[0]];
    const due = cambiaData(cambiaData(bozza, a)!, b)!;
    expect(due).toContain("Date per il recupero:\nData 1: 11/01/2027");
    expect(due).toContain("\nData 2: 18/01/2027");
    expect(cambiaData(due, c)).toBeNull();
    const una = cambiaData(due, a)!;
    expect(una).toContain("Data 1: 18/01/2027");
    expect(scritto(una, a)).toBe(false);
    expect(cambiaData(una, b)).toBe(bozza);
  });
  it("non ripete la classe già scritta nel titolo e usa «Svolto il»", () => {
    expect(bozza).toContain("Corso: 3B CORSO BASE ASELLI - X");
    expect(dataAssenze("2026-12-27", ["2026-12-20T10:00:00Z"]).getDate()).toBe(27);
  });
});
