import { type ReactNode } from "react";

const DOW = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

export function toIsoDay(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

interface Props {
  year: number;
  month: number; // 0-11
  onNavigate: (year: number, month: number) => void;
  renderDay: (isoDay: string, inMonth: boolean) => ReactNode;
  legend?: ReactNode;
}

/** Grille mensuelle réutilisée par le calendrier public et le calendrier administrateur. */
export default function MonthCalendar({ year, month, onNavigate, renderDay, legend }: Props) {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7; // lundi = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: { iso: string; day: number; inMonth: boolean }[] = [];
  const prevDays = new Date(year, month, 0).getDate();
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = prevDays - i;
    const pm = month === 0 ? 11 : month - 1;
    const py = month === 0 ? year - 1 : year;
    cells.push({ iso: toIsoDay(py, pm, d), day: d, inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) cells.push({ iso: toIsoDay(year, month, d), day: d, inMonth: true });
  while (cells.length % 7 !== 0) {
    const idx = cells.length - (startOffset + daysInMonth) + 1;
    const nm = month === 11 ? 0 : month + 1;
    const ny = month === 11 ? year + 1 : year;
    cells.push({ iso: toIsoDay(ny, nm, idx), day: idx, inMonth: false });
  }

  const prev = () => onNavigate(month === 0 ? year - 1 : year, month === 0 ? 11 : month - 1);
  const next = () => onNavigate(month === 11 ? year + 1 : year, month === 11 ? 0 : month + 1);

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="btn btn-ghost btn-sm" onClick={prev} aria-label="Mois précédent">
          ← précédent
        </button>
        <strong>
          {MONTHS[month]} {year}
        </strong>
        <button type="button" className="btn btn-ghost btn-sm" onClick={next} aria-label="Mois suivant">
          suivant →
        </button>
      </div>
      <div className="cal-grid" role="grid" aria-label={`Calendrier ${MONTHS[month]} ${year}`}>
        {DOW.map((d) => (
          <div key={d} className="dow">
            {d}
          </div>
        ))}
        {cells.map((c) => (
          <div key={c.iso} className={`cal-day${c.inMonth ? "" : " out"}`} role="gridcell">
            <span>{c.day}</span>
            {renderDay(c.iso, c.inMonth)}
          </div>
        ))}
      </div>
      {legend ? <div className="cal-legend">{legend}</div> : null}
    </div>
  );
}
