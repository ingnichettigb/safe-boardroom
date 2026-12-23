import { describe, expect, it } from "vitest";
import { leggiIncolla } from "@/features/partecipanti/incolla/leggiIncolla";

describe("incolla da Excel", () => {
  it("legge le righe senza intestazioni e ricava il sesso", () => {
    const r = leggiIncolla("Rossi\tMaria\tdsga\tRSSMRA80A41D150X\tCremona\t01/01/1980\n\nVerdi\tLuca\tA050\tERRATO\t\t\n");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.alunni[0]).toMatchObject({ last_name: "ROSSI", class_name: "DSGA", birth_date: "1980-01-01", sex: "F" });
    expect(r.errori.map((e) => e.riga)).toEqual([3]);
  });
});
