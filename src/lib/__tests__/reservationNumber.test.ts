import { describe, expect, it } from "vitest";
import { formatReservationNumber, RESERVATION_NUMBER_RE } from "../reservationNumber";

describe("numéro de dossier", () => {
  it("respecte le format BS-AAAA-0001", () => {
    expect(formatReservationNumber(2026, 1)).toBe("BS-2026-0001");
    expect(formatReservationNumber(2026, 137)).toBe("BS-2026-0137");
    expect(RESERVATION_NUMBER_RE.test("BS-2026-0042")).toBe(true);
    expect(RESERVATION_NUMBER_RE.test("BS-26-1")).toBe(false);
  });
});
