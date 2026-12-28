/* File: elenco-test.test.ts | Percorso: src/test/elenco-test.test.ts | Ultima modifica: 28/12/2026 */
import { describe, expect, it } from "vitest";
import { elencoTest } from "@/features/test/elenco";

const posto = (nome: string, state = "presente") => ({
  id: nome,
  seat_id: nome,
  participant_token: `t-${nome}`,
  student_name: nome,
  state,
});

describe("elenco del test", () => {
  it("segue il Registro, segna assenti e in attesa, non perde nessuno", () => {
    const righe = ["BIANCHI ANNA", "ROSSI MARIO", "VERDI LUCA", "AGGIUNTO ZED"].map((nome) => ({
      nome,
    }));
    const voci = elencoTest(
      righe,
      [
        posto("AGGIUNTO ZED"),
        posto("ROSSI MARIO"),
        posto("VERDI LUCA", "attesa"),
        posto("FUORI ELENCO"),
      ],
      [{ participant_token: "t-ROSSI MARIO", student_name: "ROSSI MARIO" }],
    );
    expect(voci.map((v) => [v.numero, v.stato])).toEqual([
      [1, "assente"],
      [2, "consegnato"],
      [3, "in_attesa"],
      [4, "attesa_test"],
      [null, "attesa_test"],
    ]);
  });
});
