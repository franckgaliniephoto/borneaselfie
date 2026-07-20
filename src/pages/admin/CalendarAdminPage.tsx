import { useCallback, useEffect, useMemo, useState } from "react";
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
interface BoothBlock {
  id: string; booth_id: string; start_at: string; end_at: string; reason: string | null;
}

/** "2026-08-10" -> ISO à 00:00 (ou 23:59) heure locale de l'administrateur. */
function dayToIso(day: string, endOfDay = false): string | null {
  if (!day) return null;
  const d = new Date(`${day}T${endOfDay ? "23:59:00" : "00:00:00"}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export default function CalendarAdminPage() {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [rows, setRows] = useState<CalRes[]>([]);
  const [blocks, setBlocks] = useState<BoothBlock[]>([]);
  const [booths, setBooths] = useState<Booth[]>([]);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    supabase.from("booths").select("*").order("name").then(({ data }) => setBooths((data as Booth[]) ?? []));
  }, []);

  const loadMonth = useCallback(() => {
    const from = new Date(ym.y, ym.m, -7).toISOString();
    const to = new Date(ym.y, ym.m + 1, 8).toISOString();
    supabase
      .from("reservations")
      .select("id,reservation_number,status,booth_id,customer_last_name,rental_start_at,rental_end_at")
      .in("status", ["pending", "to_check", "validated"])
      .lte("rental_start_at", to)
      .gte("rental_end_at", from)
      .then(({ data }) => setRows((data as CalRes[]) ?? []));
    supabase
      .from("booth_blocks")
      .select("*")
      .lte("start_at", to)
      .gte("end_at", from)
      .then(({ data, error }) => {
        setBlocks((data as BoothBlock[]) ?? []);
        if (error && error.message.includes("booth_blocks")) {
          setNotice({ kind: "error", text: "La table des blocages n'existe pas encore : exécutez le fichier supabase/migrations/0003_blocages.sql dans Supabase → SQL Editor (voir docs/08)." });
        }
      });
  }, [ym]);
  useEffect(loadMonth, [loadMonth]);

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
      for (const bl of blocks) {
        if (bl.booth_id === a.booth_id && rangesOverlap(a.rental_start_at, a.rental_end_at, bl.start_at, bl.end_at)) {
          ids.add(a.id); ids.add(bl.id);
        }
      }
    }
    return ids;
  }, [rows, blocks]);

  const boothName = (id: string | null) => booths.find((b) => b.id === id)?.name ?? "?";
  const dayRows = (iso: string) =>
    rows.filter((r) => r.rental_start_at.slice(0, 10) <= iso && r.rental_end_at.slice(0, 10) >= iso);
  const dayBlocks = (iso: string) =>
    blocks.filter((b) => b.start_at.slice(0, 10) <= iso && b.end_at.slice(0, 10) >= iso);

  const monthList = rows.slice().sort((a, b) => a.rental_start_at.localeCompare(b.rental_start_at));

  return (
    <>
      <h1 style={{ fontSize: "1.9rem" }}>Calendrier des bornes</h1>
      {notice && <p className={`notice ${notice.kind}`}>{notice.text}</p>}
      <MonthCalendar
        year={ym.y}
        month={ym.m}
        onNavigate={(y, m) => setYm({ y, m })}
        renderDay={(iso, inMonth) =>
          inMonth ? (
            <>
              {dayRows(iso).map((r) => (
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
              ))}
              {dayBlocks(iso).map((b) => (
                <span
                  key={b.id + iso}
                  className="evt"
                  title={`Borne bloquée${b.reason ? " — " + b.reason : ""}`}
                  style={{ background: "var(--ink)", color: "#fff", ...(conflictIds.has(b.id) ? { outline: "2px solid var(--danger)" } : {}) }}
                >
                  🔒 {boothName(b.booth_id)}{b.reason ? ` · ${b.reason}` : ""}
                </span>
              ))}
            </>
          ) : null
        }
        legend={
          <>
            <span><span className="dotswatch" style={{ background: "var(--iris-tint)" }} />Validée</span>
            <span><span className="dotswatch" style={{ background: "var(--warn-bg)" }} />En attente / à vérifier</span>
            <span><span className="dotswatch" style={{ background: "var(--ink)" }} />🔒 Borne bloquée (indisponible)</span>
            <span><span className="dotswatch" style={{ background: "var(--danger)" }} />⚠ Conflit</span>
          </>
        }
      />

      <BlockManager booths={booths} blocks={blocks} onChanged={() => { setNotice(null); loadMonth(); }} onError={(t) => setNotice({ kind: "error", text: t })} onOk={(t) => setNotice({ kind: "ok", text: t })} />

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

/* ── Blocage de bornes (entretien, congés, usage personnel) ────── */
function BlockManager(props: {
  booths: Booth[]; blocks: BoothBlock[];
  onChanged: () => void; onError: (t: string) => void; onOk: (t: string) => void;
}) {
  const { booths } = props;
  const activeBooths = booths.filter((b) => b.active);
  const [boothId, setBoothId] = useState("__all__");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [upcoming, setUpcoming] = useState<BoothBlock[]>([]);

  const loadUpcoming = useCallback(() => {
    supabase
      .from("booth_blocks")
      .select("*")
      .gte("end_at", new Date().toISOString())
      .order("start_at")
      .limit(50)
      .then(({ data }) => setUpcoming((data as BoothBlock[]) ?? []));
  }, []);
  useEffect(loadUpcoming, [loadUpcoming]);

  async function addBlock() {
    const startIso = dayToIso(from);
    const endIso = dayToIso(to || from, true);
    if (!startIso || !endIso) { props.onError("Choisissez au moins la date de début du blocage."); return; }
    if (endIso < startIso) { props.onError("La fin du blocage doit être après son début."); return; }
    const targets = boothId === "__all__" ? activeBooths.map((b) => b.id) : [boothId];
    if (targets.length === 0) { props.onError("Aucune borne active à bloquer."); return; }
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("booth_blocks").insert(
      targets.map((id) => ({
        booth_id: id,
        start_at: startIso,
        end_at: endIso,
        reason: reason.trim() || null,
        created_by: u.user?.email ?? "admin",
      })),
    );
    setBusy(false);
    if (error) { props.onError("Blocage impossible : " + error.message); return; }
    setFrom(""); setTo(""); setReason("");
    props.onOk(
      targets.length > 1
        ? `Les ${targets.length} bornes sont bloquées sur cette période : le calendrier public affichera « Complet ».`
        : "Borne bloquée sur cette période. Elle ne sera plus proposée à la validation, et le jour passera « Complet » si toutes les bornes sont prises.",
    );
    loadUpcoming();
    props.onChanged();
  }

  async function removeBlock(b: BoothBlock) {
    if (!window.confirm("Supprimer ce blocage et rendre la borne à nouveau disponible ?")) return;
    const { error } = await supabase.from("booth_blocks").delete().eq("id", b.id);
    if (error) { props.onError("Suppression impossible : " + error.message); return; }
    props.onOk("Blocage supprimé : la borne est de nouveau disponible.");
    loadUpcoming();
    props.onChanged();
  }

  const boothName = (id: string) => booths.find((x) => x.id === id)?.name ?? "?";

  return (
    <section className="card" style={{ marginTop: 20 }}>
      <h3>🔒 Bloquer une borne</h3>
      <p className="muted" style={{ fontSize: "0.9rem" }}>
        Rendez une ou toutes les bornes indisponibles sur une période (entretien, congés, usage
        personnel…). Un jour où toutes les bornes actives sont bloquées ou réservées apparaît
        « Complet » sur le site public, et une borne bloquée est signalée en conflit à la validation.
      </p>
      <div className="filters">
        <label className="fld"><span>Borne</span>
          <select value={boothId} onChange={(e) => setBoothId(e.target.value)}>
            <option value="__all__">Toutes les bornes actives</option>
            {activeBooths.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select></label>
        <label className="fld"><span>Du</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="fld"><span>Au (inclus)</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} placeholder="même jour si vide" /></label>
        <label className="fld"><span>Motif (facultatif)</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Entretien, congés…" /></label>
        <span style={{ alignSelf: "end" }}>
          <button className="btn btn-ink" disabled={busy} onClick={addBlock}>Bloquer</button>
        </span>
      </div>

      {upcoming.length > 0 && (
        <>
          <h4 style={{ margin: "14px 0 6px" }}>Blocages en cours et à venir</h4>
          {upcoming.map((b) => (
            <p key={b.id} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", margin: "4px 0" }}>
              <strong>🔒 {boothName(b.booth_id)}</strong>
              <span>du {formatDate(b.start_at)} au {formatDate(b.end_at)}</span>
              {b.reason && <span className="muted">· {b.reason}</span>}
              <button className="btn btn-ghost btn-sm" onClick={() => removeBlock(b)}>Supprimer</button>
            </p>
          ))}
        </>
      )}
    </section>
  );
}
