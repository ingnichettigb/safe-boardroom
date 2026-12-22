import { describe, expect, it } from "vitest";
import { ALL_SEATS, authorLabel, canMoveSeat, canPickSeat, claimErrorMessage, cleanStudentName, isUnlisted, rosterKeys, seatLabel, toggleHidden, visibleSeats } from "@/features/presenze/aula";

describe("classroom map", () => {
  it("has 3 blocks of 3 desks on 5 rows", () => {
    expect(ALL_SEATS).toHaveLength(45);
    expect(new Set(ALL_SEATS).size).toBe(45);
    expect(ALL_SEATS.slice(0, 9)).toEqual(["S11", "S12", "S13", "C11", "C12", "C13", "D11", "D12", "D13"]);
    expect(seatLabel("C23")).toBe("Fila 2 · Centro 3");
  });
  it("shows students only the desks the trainer did not hide", () => {
    expect(visibleSeats(["S11", "D53"])).toHaveLength(43);
    expect(visibleSeats(["S11"])).not.toContain("S11");
  });
});

describe("picking a desk", () => {
  it("allows only a visible, free desk", () => {
    expect(canPickSeat("C11", [], [])).toBe(true);
    expect(canPickSeat("C11", ["C11"], [])).toBe(false);
    expect(canPickSeat("C11", [], ["C11"])).toBe(false);
    expect(canPickSeat("X99", [], [])).toBe(false);
  });
  it("tells the student why the claim was refused", () => {
    expect(claimErrorMessage("NAME_REQUIRED")).toBe("Manca cognome e nome");
    expect(claimErrorMessage("SEAT_TAKEN")).toContain("occupato");
    expect(claimErrorMessage("ALREADY_SEATED")).toContain("già registrato");
  });
});

describe("trainer controls", () => {
  it("hides and shows a free desk, but never hides an occupied one", () => {
    expect(toggleHidden([], "S11", [])).toEqual(["S11"]);
    expect(toggleHidden(["S11"], "S11", [])).toEqual([]);
    expect(toggleHidden([], "S11", ["S11"])).toBeNull();
  });
  it("moves a seated student to any other visible desk, swapping when it is occupied", () => {
    expect(canMoveSeat("S11", "S12", [], ["S11"])).toBe(true);
    expect(canMoveSeat("S11", "S12", [], ["S11", "S12"])).toBe(true);
    expect(canMoveSeat("S11", "S12", ["S12"], ["S11"])).toBe(false);
    expect(canMoveSeat("S11", "S11", [], ["S11"])).toBe(false);
    expect(canMoveSeat("S13", "S12", [], ["S11"])).toBe(false);
  });
});

describe("orario di arrivo", () => {
  it("is rounded down to the quarter of an hour", async () => {
    const { arrivalLabel } = await import("@/features/presenze/aula");
    const at = (h: number, m: number, s = 0) => new Date(2026, 11, 20, h, m, s);
    expect(arrivalLabel(at(8, 0))).toBe("20/12/2026 08:00");
    expect(arrivalLabel(at(8, 10))).toBe("20/12/2026 08:00");
    expect(arrivalLabel(at(8, 12))).toBe("20/12/2026 08:00");
    expect(arrivalLabel(at(8, 14, 59))).toBe("20/12/2026 08:00");
    expect(arrivalLabel(at(8, 15))).toBe("20/12/2026 08:15");
    expect(arrivalLabel(at(8, 29))).toBe("20/12/2026 08:15");
    expect(arrivalLabel(at(8, 30))).toBe("20/12/2026 08:30");
    expect(arrivalLabel(at(8, 59))).toBe("20/12/2026 08:45");
    expect(arrivalLabel(at(8, 12), true)).toBe("20/12 08:00");
  });
});

describe("autore reale del post-it (solo Regia)", () => {
  it("mostra cognome, nome e banco di chi si è registrato alle Presenze", () => {
    expect(authorLabel({ real_author_name: "Mario Rossi", seat_id: "S21" })).toBe("Mario Rossi — Fila 2 · Sinistra 1");
  });
  it("senza banco registrato l'autore è «Non identificato»", () => {
    expect(authorLabel(undefined)).toBe("Non identificato");
  });
});

describe("names and class list", () => {
  const students = [
    { class_name: "3A LI", last_name: "Rossi", first_name: "Mario" },
    { class_name: "3A LI", last_name: "D'Angelo", first_name: "Niccolò" },
    { class_name: "3B LS", last_name: "Bianchi", first_name: "Anna" },
  ];
  it("always writes surname and name in capitals", () => {
    expect(cleanStudentName("  rossi   mario ")).toBe("ROSSI MARIO");
    expect(cleanStudentName("D'Angelo niccolò")).toBe("D'ANGELO NICCOLÒ");
  });
  it("finds a student on the class list whatever the order, accents or case", () => {
    const roster = rosterKeys(students, "3a  li");
    expect(isUnlisted("ROSSI MARIO", roster)).toBe(false);
    expect(isUnlisted("mario rossi", roster)).toBe(false);
    expect(isUnlisted("NICCOLO D ANGELO", roster)).toBe(false);
  });
  it("flags who is not on the class list: other classes, staff, misspelt names", () => {
    const roster = rosterKeys(students, "3A LI");
    expect(isUnlisted("BIANCHI ANNA", roster)).toBe(true);
    expect(isUnlisted("ROSI MARIO", roster)).toBe(true);
  });
  it("flags nobody when no list was loaded for the class", () => {
    expect(rosterKeys(students, "5C")).toBeNull();
    expect(rosterKeys(students, null)).toBeNull();
    expect(isUnlisted("CHIUNQUE", rosterKeys(students, "5C"))).toBe(false);
    expect(isUnlisted("CHIUNQUE", undefined)).toBe(false);
  });
  it("explains a refused name", () => {
    expect(claimErrorMessage("NOT_IN_ROSTER")).toContain("elenco");
  });
});
