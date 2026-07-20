import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import StatusBadge from "../../components/StatusBadge";
import { STATUSES, STATUS_LABELS, type Status } from "../../lib/constants";
import { formatDate, formatEuros } from "../../lib/format";
import { supabase } from "../../lib/supabase";
import type { Booth, Reservation } from "../../lib/types";

const PAGE_SIZE = 20;

export default function ReservationsListPage() {
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState<Reservation[]>([]);
  const [booths, setBooths] = useState<Booth[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const q = params.get("q") ?? "";
  const status = params.get("statut") ?? "";
  const booth = params.get("borne") ?? "";
  const from = params.get("du") ?? "";
  const to = params.get("au") ?? "";
  const sort = params.get("tri") ?? "created_desc";
  const page = Math.max(1, Number(params.get("page") ?? "1"));

  useEffect(() => {
    supabase.from("booths").select("*").order("name").then(({ data }) => setBooths((data as Booth[]) ?? []));
  }, []);

  useEffect(() => {
    setLoading(true);
    let query = supabase.from("reservations").select("*", { count: "exact" });
    if (q.trim()) {
      const like = `%${q.trim()}%`;
      query = query.or(
        `reservation_number.ilike.${like},customer_last_name.ilike.${like},customer_first_name.ilike.${like},customer_email.ilike.${like}`,
      );
    }
    if (status) query = query.eq("status", status);
    if (booth) query = query.eq("booth_id", booth);
    if (from) query = query.gte("rental_start_at", `${from}T00:00:00Z`);
    if (to) query = query.lte("rental_start_at", `${to}T23:59:59Z`);
    if (sort === "created_desc") query = query.order("created_at", { ascending: false });
    if (sort === "rental_asc") query = query.order("rental_start_at", { ascending: true });
    if (sort === "rental_desc") query = query.order("rental_start_at", { ascending: false });
    query = query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    query.then(({ data, count }) => {
      setRows((data as Reservation[]) ?? []);
      setCount(count ?? 0);
      setLoading(false);
    });
  }, [q, status, booth, from, to, sort, page]);

  const upd = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    if (k !== "page") p.delete("page");
    setParams(p, { replace: true });
  };
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <>
      <h1 style={{ fontSize: "1.9rem" }}>Réservations <span className="muted" style={{ fontSize: "1rem" }}>({count})</span></h1>
      <div className="filters">
        <label className="fld"><span>Recherche</span>
          <input type="text" placeholder="n° dossier, nom, e-mail…" value={q} onChange={(e) => upd("q", e.target.value)} /></label>
        <label className="fld"><span>Statut</span>
          <select value={status} onChange={(e) => upd("statut", e.target.value)}>
            <option value="">Tous</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select></label>
        <label className="fld"><span>Borne</span>
          <select value={booth} onChange={(e) => upd("borne", e.target.value)}>
            <option value="">Toutes</option>
            {booths.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select></label>
        <label className="fld"><span>Début entre le</span>
          <input type="date" value={from} onChange={(e) => upd("du", e.target.value)} /></label>
        <label className="fld"><span>et le</span>
          <input type="date" value={to} onChange={(e) => upd("au", e.target.value)} /></label>
        <label className="fld"><span>Tri</span>
          <select value={sort} onChange={(e) => upd("tri", e.target.value)}>
            <option value="created_desc">Plus récentes d'abord</option>
            <option value="rental_asc">Date de location ↑</option>
            <option value="rental_desc">Date de location ↓</option>
          </select></label>
      </div>

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th>Dossier</th><th>Client</th><th>Événement</th><th>Location</th><th>Borne</th><th>Total</th><th>Statut</th></tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={7}><span className="loading" /> Chargement…</td></tr>}
            {!loading && rows.length === 0 && <tr><td colSpan={7}>Aucune réservation ne correspond à ces filtres.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="num"><Link to={`/admin/reservations/${r.id}`}>{r.reservation_number}</Link></td>
                <td>{r.customer_first_name} {r.customer_last_name}<br /><span className="muted">{r.customer_email}</span></td>
                <td>{r.event_type}{r.event_city ? ` · ${r.event_city}` : ""}</td>
                <td>{formatDate(r.rental_start_at)} → {formatDate(r.rental_end_at)}</td>
                <td>{booths.find((b) => b.id === r.booth_id)?.name ?? <span className="muted">—</span>}</td>
                <td className="num">{formatEuros(r.total_price_cents)}</td>
                <td><StatusBadge status={r.status as Status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <p style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 14 }}>
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => upd("page", String(page - 1))}>← Précédent</button>
          <span className="muted">Page {page} / {pages}</span>
          <button className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => upd("page", String(page + 1))}>Suivant →</button>
        </p>
      )}
    </>
  );
}
