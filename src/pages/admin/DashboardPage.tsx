import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../../components/StatusBadge";
import type { Status } from "../../lib/constants";
import { rangesOverlap } from "../../lib/dates";
import { formatDate, formatDateTime, formatEuros } from "../../lib/format";
import { supabase } from "../../lib/supabase";

interface MiniRes {
  id: string; reservation_number: string; status: Status;
  customer_last_name: string; customer_first_name: string;
  rental_start_at: string; rental_end_at: string; booth_id: string | null;
  total_price_cents: number; deposit_amount_cents: number; balance_amount_cents: number;
  updated_at: string;
}

export default function DashboardPage() {
  const [pendingCount, setPendingCount] = useState(0);
  const [upcoming, setUpcoming] = useState<MiniRes[]>([]);
  const [monthCount, setMonthCount] = useState(0);
  const [futureValidated, setFutureValidated] = useState<MiniRes[]>([]);
  const [unsentContracts, setUnsentContracts] = useState(0);
  const [recent, setRecent] = useState<MiniRes[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const nowIso = new Date().toISOString();
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
    const cols = "id,reservation_number,status,customer_last_name,customer_first_name,rental_start_at,rental_end_at,booth_id,total_price_cents,deposit_amount_cents,balance_amount_cents,updated_at";

    Promise.all([
      supabase.from("reservations").select("id", { count: "exact", head: true }).in("status", ["pending", "to_check"]),
      supabase.from("reservations").select(cols).eq("status", "validated").gte("rental_end_at", nowIso).order("rental_start_at").limit(6),
      supabase.from("reservations").select("id", { count: "exact", head: true }).eq("status", "validated").gte("rental_start_at", monthStart).lt("rental_start_at", monthEnd),
      supabase.from("reservations").select(cols).eq("status", "validated").gte("rental_end_at", nowIso).limit(400),
      supabase.from("contracts").select("id", { count: "exact", head: true }).is("sent_at", null),
      supabase.from("reservations").select(cols).order("updated_at", { ascending: false }).limit(6),
    ]).then(([p, up, m, fut, c, rec]) => {
      setPendingCount(p.count ?? 0);
      setUpcoming((up.data as MiniRes[]) ?? []);
      setMonthCount(m.count ?? 0);
      setFutureValidated((fut.data as MiniRes[]) ?? []);
      setUnsentContracts(c.count ?? 0);
      setRecent((rec.data as MiniRes[]) ?? []);
      setLoading(false);
    });
  }, []);

  const revenueCents = futureValidated.reduce((s, r) => s + r.total_price_cents, 0);
  const depositsCents = futureValidated.reduce((s, r) => s + r.deposit_amount_cents, 0);
  const conflicts = futureValidated.filter((a) =>
    futureValidated.some(
      (b) => b.id !== a.id && a.booth_id && a.booth_id === b.booth_id &&
        rangesOverlap(a.rental_start_at, a.rental_end_at, b.rental_start_at, b.rental_end_at),
    ),
  );

  if (loading) return <p><span className="loading" /> Chargement du tableau de bord…</p>;

  return (
    <>
      <h1 style={{ fontSize: "1.9rem" }}>Tableau de bord</h1>
      <div className="grid-3" style={{ marginBottom: 8 }}>
        <div className="kpi"><b>{pendingCount}</b><span>demandes en attente / à vérifier</span></div>
        <div className="kpi"><b>{monthCount}</b><span>réservations validées ce mois-ci</span></div>
        <div className="kpi"><b>{formatEuros(revenueCents)}</b><span>chiffre d'affaires prévisionnel (validées à venir)</span></div>
      </div>
      <div className="grid-3">
        <div className="kpi"><b>{formatEuros(depositsCents)}</b><span>acomptes attendus · solde {formatEuros(revenueCents - depositsCents)}</span></div>
        <div className="kpi"><b>{unsentContracts}</b><span>contrats générés non envoyés</span></div>
        <div className="kpi" style={conflicts.length ? { borderColor: "var(--danger)" } : undefined}>
          <b>{conflicts.length}</b><span>conflits de dates détectés</span>
        </div>
      </div>

      {conflicts.length > 0 && (
        <p className="notice error">
          ⚠ Conflit possible : {conflicts.map((c) => c.reservation_number).join(", ")} — vérifiez le{" "}
          <Link to="/admin/calendrier">calendrier</Link>.
        </p>
      )}

      <div className="grid-2" style={{ marginTop: 20, alignItems: "start" }}>
        <section>
          <h2>Prochaines réservations validées</h2>
          {upcoming.length === 0 && <p className="muted">Aucune réservation validée à venir.</p>}
          {upcoming.map((r) => (
            <div className="card" key={r.id} style={{ padding: 14, marginBottom: 10 }}>
              <Link to={`/admin/reservations/${r.id}`} className="mono"><strong>{r.reservation_number}</strong></Link>{" "}
              — {r.customer_first_name} {r.customer_last_name}
              <br />
              <span className="muted">
                {formatDate(r.rental_start_at)} → {formatDate(r.rental_end_at)} · {formatEuros(r.total_price_cents)}
              </span>
            </div>
          ))}
        </section>
        <section>
          <h2>Derniers dossiers modifiés</h2>
          {recent.map((r) => (
            <div className="card" key={r.id} style={{ padding: 14, marginBottom: 10 }}>
              <Link to={`/admin/reservations/${r.id}`} className="mono"><strong>{r.reservation_number}</strong></Link>{" "}
              <StatusBadge status={r.status} />
              <br />
              <span className="muted">
                {r.customer_first_name} {r.customer_last_name} · modifié le {formatDateTime(r.updated_at)}
              </span>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
