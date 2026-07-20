/** Format officiel du numéro de dossier : BS-AAAA-0001 (la séquence est générée côté serveur). */
export function formatReservationNumber(year: number, value: number): string {
  return `BS-${year}-${String(value).padStart(4, "0")}`;
}

export const RESERVATION_NUMBER_RE = /^BS-\d{4}-\d{4,}$/;
