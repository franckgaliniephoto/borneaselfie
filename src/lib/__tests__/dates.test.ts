import { describe, expect, it } from "vitest";
import { isWeekendDateString, rangesOverlap, weekdayOnlyAllows, isPastDateString } from "../dates";

describe("rangesOverlap", () => {
  it("détecte un chevauchement", () => {
    expect(
      rangesOverlap("2026-08-01T10:00Z", "2026-08-03T10:00Z", "2026-08-02T10:00Z", "2026-08-05T10:00Z"),
    ).toBe(true);
  });
  it("ne signale pas deux périodes disjointes", () => {
    expect(
      rangesOverlap("2026-08-01T10:00Z", "2026-08-02T10:00Z", "2026-08-03T10:00Z", "2026-08-04T10:00Z"),
    ).toBe(false);
  });
});

describe("contrainte demi-journée = semaine uniquement", () => {
  it("identifie samedi et dimanche", () => {
    expect(isWeekendDateString("2026-07-25")).toBe(true); // samedi
    expect(isWeekendDateString("2026-07-26")).toBe(true); // dimanche
    expect(isWeekendDateString("2026-07-22")).toBe(false); // mercredi
  });
  it("bloque une formule semaine sur un week-end", () => {
    expect(weekdayOnlyAllows("2026-07-22", "2026-07-22")).toBe(true);
    expect(weekdayOnlyAllows("2026-07-24", "2026-07-25")).toBe(false);
  });
});

describe("isPastDateString", () => {
  it("bloque les dates passées", () => {
    const today = new Date(2026, 6, 20);
    expect(isPastDateString("2026-07-19", today)).toBe(true);
    expect(isPastDateString("2026-07-20", today)).toBe(false);
  });
});
