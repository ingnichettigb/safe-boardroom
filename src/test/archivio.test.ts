import { describe, expect, it } from "vitest";
import { corsoSvolto, storia, type Dati } from "@/features/archivio/logica";
import type { Session } from "@/lib/safeboard";

const s = (id: string, held: string | null) => ({ id, course_kind: null, held_date: held, deleted_at: null }) as unknown as Session;
const rossi = { session_id: "a", last_name: "ROSSI", first_name: "ANNA", class_name: "4C" };

describe("archivio", () => {
  const d: Dati = { sessioni: [s("a", "2026-10-01"), s("b", null)], iscritti: [rossi], presenze: [] };
  it("è archiviabile solo il corso svolto", () => {
    expect(corsoSvolto(d.sessioni[0]!, d)).toBe(true);
    expect(corsoSvolto(d.sessioni[1]!, d)).toBe(false);
  });
  it("distingue assente, recuperato e presente", () => {
    expect(storia(d)[0]!.esito).toBe("assente");
    const dopo = { ...d, presenze: [{ session_id: "b", student_name: "ROSSI ANNA" }] };
    expect(storia(dopo).map((v) => v.esito)).toEqual(["recuperato", "presente"]);
  });
});
