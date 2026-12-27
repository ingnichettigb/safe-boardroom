/* File: src/test/test-corso.test.ts | Progetto: SafeBoard | Data: 27/12/2026 | Scopo: test del corso nel PDF del Registro */
import { describe, expect, it } from "vitest";
import { testDelCorso } from "@/features/registro/test-corso";
import type { Scheda } from "@/features/test/db";

const scheda = (session_id: string, participant_token: string, student_name: string, score: number, submitted_at = "2026-12-01T10:00:00Z"): Scheda => ({
  id: `${session_id}-${participant_token}`, session_id, participant_token, student_name, score, submitted_at,
  kind: "specifico", answers: [], correct: Array(10).fill(true), seat_id: "A1",
});
const posto = (session_id: string, participant_token: string, student_name: string) => ({ session_id, participant_token, student_name });
const cf = (session_id: string, participant_token: string, fiscal_code: string) => ({ session_id, participant_token, fiscal_code });

describe("testDelCorso", () => {
  it("tiene la consegna migliore fra le sedute", () => {
    const r = testDelCorso([scheda("s1", "a", "ROSSI MARIO", 8), scheda("s2", "b", "Rossi Mario", 6, "2026-12-08T10:00:00Z")], [], []);
    expect(r.schede.map((s) => s.score)).toEqual([8]);
  });
  it("a parità tiene la più recente", () => {
    const r = testDelCorso([scheda("s1", "a", "ROSSI MARIO", 8), scheda("s2", "b", "ROSSI MARIO", 8, "2026-12-08T10:00:00Z")], [], []);
    expect(r.schede[0]?.session_id).toBe("s2");
  });
  it("elenca una volta chi era presente e non ha consegnato", () => {
    const r = testDelCorso(
      [scheda("s1", "a", "ROSSI MARIO", 8)],
      [posto("s1", "a", "ROSSI MARIO"), posto("s2", "c", "ROSSI MARIO"), posto("s1", "d", "BIANCHI ANNA"), posto("s2", "e", "BIANCHI ANNA")],
      [],
    );
    expect(r.mancanti).toEqual(["BIANCHI ANNA"]);
  });
  it("non unisce due omonimi presenti nella stessa seduta", () => {
    const r = testDelCorso([scheda("s1", "a", "ROSSI MARIO", 8)], [posto("s1", "a", "ROSSI MARIO"), posto("s1", "b", "ROSSI MARIO")], []);
    expect(r.mancanti).toEqual(["ROSSI MARIO"]);
  });
  it("riconosce dal codice fiscale un nome scritto in modo diverso", () => {
    const r = testDelCorso(
      [scheda("s1", "a", "ROSSI MARIO", 5), scheda("s2", "b", "ROSSI M.", 9)],
      [],
      [cf("s1", "a", "RSSMRA"), cf("s2", "b", "rssmra")],
    );
    expect(r.schede.map((s) => s.score)).toEqual([9]);
  });
  it("tiene distinti gli omonimi con codice fiscale diverso", () => {
    const r = testDelCorso([scheda("s1", "a", "ROSSI MARIO", 5), scheda("s2", "b", "ROSSI MARIO", 9)], [], [cf("s1", "a", "UNO"), cf("s2", "b", "DUE")]);
    expect(r.schede).toHaveLength(2);
  });
  it("non segna mancante chi ha il nome corretto in Presenze dopo il test", () => {
    const r = testDelCorso([scheda("s1", "a", "ROSI MARIO", 7)], [posto("s2", "b", "ROSSI MARIO"), posto("s1", "a", "ROSSI MARIO")], []);
    expect(r.mancanti).toEqual([]);
  });
});
