import { describe, expect, it } from "vitest";
import { PREDEFINITI, applica, campiVerbali, valida } from "./dati";

describe("dati scuola", () => {
  it("dal: i corsi precedenti tengono il vecchio dirigente", () => {
    const v = applica([], { dirigente: "NUOVO" }, "2027-09-01");
    expect(valida(v, "2027-08-31").dirigente).toBe(PREDEFINITI.dirigente);
    expect(valida(v, "2027-09-01").dirigente).toBe("NUOVO");
  });
  it("per tutto: cambia solo il campo modificato in ogni versione", () => {
    const v = applica(applica([], { dirigente: "NUOVO" }, "2027-09-01"), { localita: "X" }, null);
    expect(valida(v, "2026-01-01")).toMatchObject({ localita: "X", dirigente: PREDEFINITI.dirigente });
    expect(valida(v, "2028-01-01")).toMatchObject({ localita: "X", dirigente: "NUOVO" });
  });
  it("progetto formativo: il nuovo protocollo vale solo dalla data scelta", () => {
    const v = applica([], { protocollo: "9999" }, "2027-09-01");
    expect(campiVerbali(valida(v, "2027-08-31")).protocollo).toBe("7661");
    expect(campiVerbali(valida(v, "2027-09-01")).protocollo).toBe("9999");
  });
});
