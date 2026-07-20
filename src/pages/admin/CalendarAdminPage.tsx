import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import MonthCalendar from "../../components/MonthCalendar";
import { STATUS_LABELS, type Status } from "../../lib/constants";
import { rangesOverlap } from "../../lib/dates";
import { formatDate } from "../../lib/format";
import { supabase } from "../../lib/supabase";
import type { Booth } from "../../lib/types";

interface CalRes {
  id: string; reservation_number: string; status: Status; booth_id: string | null;
  customer_last_name: string; rental_start_at: string; rental_end_at: string;
}

export default function CalendarAdminPage() {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [rows, setRows] = useState<CalRes[]>([]);
  const [booths, setBooths] = useState<Booth[]>([]);

  useEffect(() => {
    supabase.from("booths").select("*").order("name").then(({ data }) => setBooths((data as Booth[]) ?? []));
  }, []);

  useEffect(() => {
    const from = new Date(ym.y, ym.m, -7).toISOString();
    const to = new Date(ym.y, ym.m + 1, 8).toISOString();
    supabase
      .from("reservations")
      .select("id,reservation_number,status,booth_id,customer_last_name,rental_start_at,rental_end_at")
      .in("status", ["pending", "to_check", "validated"])
      .lte("rental_start_at", to)
      .gte("rental_end_at", from)
      .then(({ data }) => setRows((data as CalRes[]) ?? []));
  }, [ym]);

  const conflictIds = useMemo(() => {
    const validated = rows.filter((r) => r.status === "validated" && r.booth_id);
    const ids = new Set<string>();
    for (const a of validated) {
      for (const b of validated) {
        if (a.id !== b.id && a.booth_id === b.booth_id &&
          rangesOverlap(a.rental_start_at, a.rental_end_at, b.rental_start_at, b.rental_end_at)) {
          ids.add(a.id); ids.add(b.id);
        }
      }
    }
    return ids;
  }, [rows]);

  const boothName = (id: string | null) => booths.find((b) => b.id === id)?.name ?? "?";
  const dayRows = (iso: string) =>
    rows.filter((r) => r.rental_start_at.slice(0, 10) <= iso && r.rental_end_at.slice(0, 10) >= iso);

  const monthList = rows
    .slice()
    .sort((a, b) => a.rental_start_at.localeCompare(b.rental_start_at));

  return (
    <>
      <h1 style={{ fontSize: "1.9rem" }}>Calendrier des bornes</h1>
      <MonthCalendar
        year={ym.y}
        month={ym.m}
        onNavigate={(y, m) => setYm({ y, m })}
        renderDay={(iso, inMonth) =>
          inMonth
            ? dayRows(iso).map((r) => (
                <Link
                  key={r.id + iso}
                  to={`/admin/reservations/${r.id}`}
                  className="evt"
                  title={`${r.reservation_number} · ${STATUS_LABELS[r.status]} · ${boothName(r.booth_id)}`}
                  style={
                    conflictIds.has(r.id)
                      ? { background: "var(--danger)", color: "#fff" }
                      : r.status !== "validated"
                        ? { background: "var(--warn-bg)", color: "var(--warn)" }
                        : undefined
                  }
                >
                  {conflictIds.has(r.id) ? "⚠ " : ""}{boothName(r.booth_id)} · {r.customer_last_name}
                </Link>
              ))
            : null
        }
        legend={
          <>
            <span><span className="dotswatch" style={{ background: "var(--iris-tint)" }} />Validée</span>
            <span><span className="dotswatch" style={{ background: "var(--warn-bg)" }} />En attente / à vérifier</span>
            <span><span className="dotswatch" style={{ background: "var(--danger)" }} />⚠ Conflit (même borne, dates qui se chevauchent)</span>
          </>
        }
      />

      <h2 style={{ marginTop: 26 }}>Réservations du mois</h2>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>Dossier</th><th>Client</th><th>Borne</th><th>Du</th><th>Au</th><th>Statut</th></tr></thead>
          <tbody>
            {monthList.length === 0 && <tr><td colSpan={6}>Aucune réservation sur cette période.</td></tr>}
            {monthList.map((r) => (
              <tr key={r.id}>
                <td className="num"><Link to={`/admin/reservations/${r.id}`}>{r.reservation_number}</Link>{conflictIds.has(r.id) ? " ⚠" : ""}</td>
                <td>{r.customer_last_name}</td>
                <td>{boothName(r.booth_id)}</td>
                <td>{formatDate(r.rental_start_at)}</td>
                <td>{formatDate(r.rental_end_at)}</td>
                <td>{STATUS_LABELS[r.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
