import { describe, expect, it } from "vitest";
import { computeTotals, suggestedDepositCents } from "../pricing";

describe("computeTotals", () => {
  it("calcule total et solde (solde = total − acompte)", () => {
    const t = computeTotals({
      basePriceCents: 38900,
      deliveryFeeCents: 5000,
      discountCents: 1000,
      depositCents: 12000,
    });
    expect(t.totalCents).toBe(42900);
    expect(t.balanceCents).toBe(30900);
  });
  it("plafonne l'acompte au total et interdit les montants négatifs", () => {
    const t = computeTotals({
      basePriceCents: 20000,
      deliveryFeeCents: 0,
      discountCents: 50000,
      depositCents: 99900,
    });
    expect(t.totalCents).toBe(0);
    expect(t.balanceCents).toBe(0);
  });
  it("formule week-end 450 tirages sans options : 389,00 €", () => {
    const t = computeTotals({
      basePriceCents: 38900,
      deliveryFeeCents: 0,
      discountCents: 0,
      depositCents: 0,
    });
    expect(t.totalCents).toBe(38900);
    expect(t.balanceCents).toBe(38900);
  });
});

describe("suggestedDepositCents", () => {
  it("propose 30 % arrondi à l'euro", () => {
    expect(suggestedDepositCents(38900, 30)).toBe(11700);
    expect(suggestedDepositCents(20000, 30)).toBe(6000);
  });
});
