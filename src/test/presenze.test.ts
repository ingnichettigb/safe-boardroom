import { describe, expect, it } from "vitest";
import { ALL_SEATS, canMoveSeat, canPickSeat, claimErrorMessage, seatLabel, toggleHidden, visibleSeats } from "@/features/presenze/aula";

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
