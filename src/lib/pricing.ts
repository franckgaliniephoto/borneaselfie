export interface TotalsInput {
  basePriceCents: number;
  deliveryFeeCents: number;
  discountCents: number;
  depositCents: number;
}
export interface Totals {
  totalCents: number;
  balanceCents: number;
}

/**
 * Calcul de référence (répliqué à l'identique côté Edge Function) :
 *   total = base + livraison − remise   (jamais négatif)
 *   solde = total − acompte             (jamais négatif ; acompte plafonné au total)
 */
export function computeTotals(input: TotalsInput): Totals {
  const base = clampCents(input.basePriceCents);
  const delivery = clampCents(input.deliveryFeeCents);
  const discount = clampCents(input.discountCents);
  const totalCents = Math.max(base + delivery - discount, 0);
  const deposit = Math.min(clampCents(input.depositCents), totalCents);
  return { totalCents, balanceCents: totalCents - deposit };
}

export function suggestedDepositCents(totalCents: number, percent: number): number {
  const p = Number.isFinite(percent) && percent > 0 ? percent : 30;
  // Arrondi à l'euro le plus proche pour un montant "propre" sur le contrat.
  return Math.min(Math.round((totalCents * p) / 100 / 100) * 100, totalCents);
}

function clampCents(v: number): number {
  return Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
}
