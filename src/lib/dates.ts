/** Chevauchement de deux intervalles [aStart, aEnd] et [bStart, bEnd] (bornes incluses). */
export function rangesOverlap(
  aStart: string | Date,
  aEnd: string | Date,
  bStart: string | Date,
  bEnd: string | Date,
): boolean {
  const a1 = toTime(aStart);
  const a2 = toTime(aEnd);
  const b1 = toTime(bStart);
  const b2 = toTime(bEnd);
  if ([a1, a2, b1, b2].some(Number.isNaN)) return false;
  return a1 <= b2 && b1 <= a2;
}

function toTime(d: string | Date): number {
  return (d instanceof Date ? d : new Date(d)).getTime();
}

/** "2026-08-15" tombe-t-il un samedi ou un dimanche (calendrier local français) ? */
export function isWeekendDateString(isoDate: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!m) return false;
  // Date UTC à midi : le jour de semaine d'une date civile est indépendant du fuseau.
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  const wd = d.getUTCDay();
  return wd === 0 || wd === 6;
}

/** Une formule "semaine uniquement" est-elle compatible avec la période demandée ? */
export function weekdayOnlyAllows(startIsoDate: string, endIsoDate: string): boolean {
  return !isWeekendDateString(startIsoDate) && !isWeekendDateString(endIsoDate);
}

export function isPastDateString(isoDate: string, today = new Date()): boolean {
  const t = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate(),
  ).padStart(2, "0")}`;
  return isoDate < t;
}
