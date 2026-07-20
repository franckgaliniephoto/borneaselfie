import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import StatusBadge from "../../components/StatusBadge";
import { STATUS_LABELS, type Status } from "../../lib/constants";
import { formatDate, formatDateTime, formatEuros, parseEurosToCents } from "../../lib/format";
import { computeTotals, suggestedDepositCents } from "../../lib/pricing";
import { functionsUrl, supabase } from "../../lib/supabase";
import type { Booth, ContractRow, EmailLog, Package, Reservation } from "../../lib/types";

function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function localInputToIso(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

interface HistoryRow { id: string; previous_status: string | null; new_status: string; changed_by: string | null; reason: string | null; created_at: string; }

export default function ReservationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [r, setR] = useState<Reservation | null>(null);
  const [booths, setBooths] = useState<Booth[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [emails, setEmails] = useState<EmailLog[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [notice, setNotice] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);
  const [showValidate, setShowValidate] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    supabase.from("reservations").select("*").eq("id", id).maybeSingle()
      .then(({ data }) => setR((data as Reservation) ?? null));
    supabase.from("contracts").select("*").eq("reservation_id", id).order("version", { ascending: false })
      .then(({ data }) => setContracts((data as ContractRow[]) ?? []));
    supabase.from("email_logs").select("*").eq("reservation_id", id).order("created_at", { ascending: false })
      .then(({ data }) => setEmails((data as EmailLog[]) ?? []));
    supabase.from("reservation_status_history").select("*").eq("reservation_id", id).order("created_at", { ascending: false })
      .then(({ data }) => setHistory((data as HistoryRow[]) ?? []));
  }, [id]);

  useEffect(() => {
    load();
    supabase.from("booths").select("*").order("name").then(({ data }) => setBooths((data as Booth[]) ?? []));
    supabase.from("packages").select("*").order("price_cents").then(({ data }) => setPackages((data as Package[]) ?? []));
    supabase.from("settings").select("*").then(({ data }) => {
      const s: Record<string, unknown> = {};
      for (const row of (data as { key: string; value: unknown }[]) ?? []) s[row.key] = row.value;
      setSettings(s);
    });
  }, [load]);

  const upd = (patch: Partial<Reservation>) => setR((prev) => (prev ? { ...prev, ...patch } : prev));

  async function save() {
    if (!r) return;
    setBusy(true);
    const { id: _omit, created_at, updated_at, ...rest } = r;
    const { error } = await supabase.from("reservations").update(rest).eq("id", r.id);
    setBusy(false);
    setNotice(error
      ? { kind: "error", text: "Enregistrement impossible : " + error.message }
      : { kind: "ok", text: "Modifications enregistrées." });
    if (!error) load();
  }

  async function setStatus(newStatus: Status, reason?: string) {
    if (!r) return;
    setBusy(true);
    const patch: Partial<Reservation> = { status: newStatus };
    if (newStatus === "cancelled") patch.cancelled_at = new Date().toISOString();
    const { error } = await supabase.from("reservations").update(patch).eq("id", r.id);
    if (!error) {
      const { data: u } = await supabase.auth.getUser();
      await supabase.from("reservation_status_history").insert({
        reservation_id: r.id, previous_status: r.status, new_status: newStatus,
        changed_by: u.user?.email ?? "admin", reason: reason ?? null,
      });
    }
    setBusy(false);
    setNotice(error ? { kind: "error", text: error.message } : { kind: "ok", text: `Statut : ${STATUS_LABELS[newStatus]}.` });
    load();
  }

  async function callFunction(name: string, body: Record<string, unknown>): Promise<{ ok: boolean; error?: string; [k: string]: unknown }> {
    const { data: sess } = await supabase.auth.getSession();
    const token = sess.session?.access_token ?? "";
    const res = await fetch(functionsUrl(name), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? "",
      },
      body: JSON.stringify(body),
    });
    return res.json().catch(() => ({ ok: false, error: "Réponse illisible du serveur." }));
  }

  async function downloadContract(c: ContractRow) {
    const { data, error } = await supabase.storage.from("contracts").createSignedUrl(c.storage_path, 300);
    if (error || !data) setNotice({ kind: "error", text: "Lien de téléchargement impossible : " + (error?.message ?? "") });
    else window.open(data.signedUrl, "_blank", "noopener");
  }

  async function resendContract() {
    if (!r) return;
    setBusy(true);
    const json = await callFunction("resend-email", { reservation_id: r.id, email_type: "contract" });
    setBusy(false);
    setNotice(json.ok ? { kind: "ok", text: "Contrat renvoyé au client." } : { kind: "error", text: json.error ?? "Échec du renvoi." });
    load();
  }

  if (!r) return <p><span className="loading" /> Chargement du dossier…</p>;
  const canValidate = r.status === "pending" || r.status === "to_check";

  return (
    <>
      <p><Link to="/admin/reservations">← Toutes les réservations</Link></p>
      <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
        <h1 style={{ fontSize: "1.8rem", margin: 0 }} className="mono">{r.reservation_number}</h1>
        <StatusBadge status={r.status} />
      </div>
      <p className="muted">Demande reçue le {formatDateTime(r.created_at)} · dernière modification le {formatDateTime(r.updated_at)}</p>
      {notice && <p className={`notice ${notice.kind === "ok" ? "ok" : notice.kind === "error" ? "error" : "info"}`}>{notice.text}</p>}

      <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {canValidate && <button className="btn btn-primary" onClick={() => setShowValidate(true)}>Valider la réservation…</button>}
        {canValidate && <button className="btn btn-danger" onClick={() => setShowReject(true)}>Refuser…</button>}
        {canValidate && r.status !== "to_check" && <button className="btn btn-ghost" onClick={() => setStatus("to_check")}>Marquer « à vérifier »</button>}
        {r.status === "validated" && <button className="btn btn-ghost" onClick={() => setShowValidate(true)}>Régénérer contrat / renvoyer…</button>}
        {r.status === "validated" && <button className="btn btn-ghost" onClick={() => setStatus("completed")}>Marquer terminée</button>}
        {(r.status === "validated" || canValidate) && (
          <button className="btn btn-ghost" onClick={() => { const why = window.prompt("Motif de l'annulation (facultatif) :") ?? undefined; void setStatus("cancelled", why); }}>
            Annuler la réservation
          </button>
        )}
        {(r.status === "completed" || r.status === "rejected" || r.status === "cancelled") && (
          <button className="btn btn-ghost" onClick={() => setStatus("archived")}>Archiver</button>
        )}
      </p>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <section className="card">
          <h3>Client</h3>
          <div className="grid-2">
            <label className="fld"><span>Nom</span><input value={r.customer_last_name} onChange={(e) => upd({ customer_last_name: e.target.value })} /></label>
            <label className="fld"><span>Prénom</span><input value={r.customer_first_name} onChange={(e) => upd({ customer_first_name: e.target.value })} /></label>
          </div>
          <label className="fld"><span>Adresse</span><input value={r.customer_address} onChange={(e) => upd({ customer_address: e.target.value })} /></label>
          <div className="grid-2">
            <label className="fld"><span>Code postal</span><input value={r.customer_postal_code} onChange={(e) => upd({ customer_postal_code: e.target.value })} /></label>
            <label className="fld"><span>Ville</span><input value={r.customer_city} onChange={(e) => upd({ customer_city: e.target.value })} /></label>
          </div>
          <div className="grid-2">
            <label className="fld"><span>Téléphone</span><input value={r.customer_phone} onChange={(e) => upd({ customer_phone: e.target.value })} /></label>
            <label className="fld"><span>E-mail</span><input value={r.customer_email} onChange={(e) => upd({ customer_email: e.target.value })} /></label>
          </div>
          <p className="muted" style={{ fontSize: "0.85rem" }}>
            Consentements : confidentialité {r.consent_privacy ? "✔" : "✖"} · offres commerciales {r.consent_marketing ? "✔" : "✖"}
          </p>
        </section>

        <section className="card">
          <h3>Événement &amp; location</h3>
          <div className="grid-2">
            <label className="fld"><span>Type</span><input value={r.event_type} onChange={(e) => upd({ event_type: e.target.value })} /></label>
            <label className="fld"><span>Invités</span><input type="number" value={r.guest_count ?? ""} onChange={(e) => upd({ guest_count: e.target.value === "" ? null : Number(e.target.value) })} /></label>
          </div>
          <label className="fld"><span>Lieu</span><input value={r.event_location_name ?? ""} onChange={(e) => upd({ event_location_name: e.target.value })} /></label>
          <div className="grid-2">
            <label className="fld"><span>Ville du lieu</span><input value={r.event_city ?? ""} onChange={(e) => upd({ event_city: e.target.value })} /></label>
            <label className="fld"><span>Adresse du lieu</span><input value={r.event_address ?? ""} onChange={(e) => upd({ event_address: e.target.value })} /></label>
          </div>
          <div className="grid-2">
            <label className="fld"><span>Début de location</span>
              <input type="datetime-local" value={isoToLocalInput(r.rental_start_at)} onChange={(e) => upd({ rental_start_at: localInputToIso(e.target.value) ?? r.rental_start_at })} /></label>
            <label className="fld"><span>Fin de location</span>
              <input type="datetime-local" value={isoToLocalInput(r.rental_end_at)} onChange={(e) => upd({ rental_end_at: localInputToIso(e.target.value) ?? r.rental_end_at })} /></label>
          </div>
          <label className="fld"><span>Borne attribuée</span>
            <select value={r.booth_id ?? ""} onChange={(e) => upd({ booth_id: e.target.value || null })}>
              <option value="">— non attribuée —</option>
              {booths.map((b) => <option key={b.id} value={b.id}>{b.name}{b.active ? "" : " (inactive)"}</option>)}
            </select></label>
          <label className="fld"><span>Livraison</span>
            <select value={r.delivery_required ? "yes" : "no"} onChange={(e) => upd({ delivery_required: e.target.value === "yes" })}>
              <option value="no">Retrait au studio</option><option value="yes">Livraison / installation / reprise</option>
            </select></label>
          {r.delivery_required && (
            <>
              <label className="fld"><span>Adresse de livraison</span><input value={r.delivery_address ?? ""} onChange={(e) => upd({ delivery_address: e.target.value })} /></label>
              <label className="fld"><span>Instructions (accès, étage, horaires…)</span><textarea value={r.delivery_instructions ?? ""} onChange={(e) => upd({ delivery_instructions: e.target.value })} /></label>
              <label className="fld"><span>Contact sur place</span><input value={r.on_site_contact ?? ""} onChange={(e) => upd({ on_site_contact: e.target.value })} /></label>
            </>
          )}
        </section>
      </div>

      <div className="grid-2" style={{ alignItems: "start", marginTop: 18 }}>
        <section className="card">
          <h3>Tarifs</h3>
          <div className="summary-box">
            <dl>
              <dt>Formule</dt><dd>{packages.find((p) => p.id === r.package_id)?.name ?? "—"}</dd>
              <dt>Base</dt><dd>{formatEuros(r.base_price_cents)}</dd>
              <dt>Livraison</dt><dd>{formatEuros(r.delivery_fee_cents)}</dd>
              <dt>Remise</dt><dd>− {formatEuros(r.discount_cents)}</dd>
              <dt>Total TTC</dt><dd><strong>{formatEuros(r.total_price_cents)}</strong></dd>
              <dt>Acompte</dt><dd>{formatEuros(r.deposit_amount_cents)}</dd>
              <dt>Solde</dt><dd>{formatEuros(r.balance_amount_cents)}</dd>
              <dt>Caution</dt><dd>{formatEuros(r.security_deposit_amount_cents)} (chèque)</dd>
            </dl>
          </div>
          <p className="muted" style={{ fontSize: "0.88rem" }}>
            Les montants définitifs se règlent dans la fenêtre « Valider la réservation » : ils sont
            recalculés et vérifiés côté serveur au moment de la validation.
          </p>
          <label className="fld"><span>Notes visibles du client (e-mails)</span><textarea value={r.public_notes ?? ""} onChange={(e) => upd({ public_notes: e.target.value })} /></label>
          <label className="fld"><span>Notes internes</span><textarea value={r.internal_notes ?? ""} onChange={(e) => upd({ internal_notes: e.target.value })} /></label>
          <button className="btn btn-ink" disabled={busy} onClick={save}>Enregistrer les modifications</button>
        </section>

        <section className="card">
          <h3>Contrats</h3>
          {contracts.length === 0 && <p className="muted">Aucun contrat généré pour l'instant. La validation en crée un automatiquement.</p>}
          {contracts.map((c) => (
            <p key={c.id} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span className="mono">v{c.version}</span> {c.file_name}
              <span className="muted">· généré le {formatDate(c.generated_at)} · {c.sent_at ? `envoyé le ${formatDate(c.sent_at)}` : "non envoyé"}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => downloadContract(c)}>Télécharger</button>
            </p>
          ))}
          {contracts.length > 0 && (
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={resendContract}>Renvoyer le contrat par e-mail</button>
          )}

          <h3 style={{ marginTop: 18 }}>Historique</h3>
          {history.map((h) => (
            <p key={h.id} style={{ margin: "4px 0", fontSize: "0.9rem" }}>
              <span className="muted">{formatDateTime(h.created_at)}</span> — {h.previous_status ? `${STATUS_LABELS[h.previous_status as Status] ?? h.previous_status} → ` : ""}
              <strong>{STATUS_LABELS[h.new_status as Status] ?? h.new_status}</strong>
              {h.changed_by ? ` · ${h.changed_by}` : ""}{h.reason ? ` · ${h.reason}` : ""}
            </p>
          ))}

          <h3 style={{ marginTop: 18 }}>E-mails envoyés</h3>
          {emails.length === 0 && <p className="muted">Aucun e-mail pour ce dossier.</p>}
          {emails.map((m) => (
            <p key={m.id} style={{ margin: "4px 0", fontSize: "0.9rem" }}>
              <span className="muted">{formatDateTime(m.created_at)}</span> — {m.email_type} → {m.recipient} ·{" "}
              <strong>{m.status}</strong>{m.error_message ? ` (${m.error_message})` : ""}
            </p>
          ))}
        </section>
      </div>

      {showValidate && (
        <ValidationModal
          reservation={r} booths={booths} packages={packages} settings={settings}
          onClose={() => setShowValidate(false)}
          onDone={(text) => { setShowValidate(false); setNotice({ kind: "ok", text }); load(); }}
          onError={(text) => setNotice({ kind: "error", text })}
          callFunction={callFunction}
        />
      )}
      {showReject && (
        <RejectModal
          onClose={() => setShowReject(false)}
          onConfirm={async (message) => {
            setBusy(true);
            const json = await callFunction("reject-reservation", { reservation_id: r.id, message });
            setBusy(false); setShowReject(false);
            setNotice(json.ok ? { kind: "ok", text: "Demande refusée : le client a été prévenu par e-mail." } : { kind: "error", text: json.error ?? "Échec du refus." });
            load();
          }}
        />
      )}
    </>
  );
}

/* ── Fenêtre de validation ─────────────────────────────────────── */
function ValidationModal(props: {
  reservation: Reservation; booths: Booth[]; packages: Package[]; settings: Record<string, unknown>;
  onClose: () => void; onDone: (msg: string) => void; onError: (msg: string) => void;
  callFunction: (name: string, body: Record<string, unknown>) => Promise<{ ok: boolean; error?: string; [k: string]: unknown }>;
}) {
  const { reservation: r, booths, packages, settings } = props;
  const activeBooths = booths.filter((b) => b.active);
  const depositPct = Number(settings["deposit_percent_default"] ?? 30);

  const [startLocal, setStartLocal] = useState(isoToLocalInput(r.rental_start_at));
  const [endLocal, setEndLocal] = useState(isoToLocalInput(r.rental_end_at));
  const [boothId, setBoothId] = useState(r.booth_id ?? "");
  const [packageId, setPackageId] = useState(r.package_id ?? "");
  const [baseStr, setBaseStr] = useState(String(r.base_price_cents / 100));
  const [deliveryStr, setDeliveryStr] = useState(String((r.delivery_required ? Number(settings["delivery_fee_cents"] ?? 0) || r.delivery_fee_cents : r.delivery_fee_cents) / 100));
  const [discountStr, setDiscountStr] = useState(String(r.discount_cents / 100));
  const [depositStr, setDepositStr] = useState("");
  const [message, setMessage] = useState("");
  const [force, setForce] = useState(false);
  const [conflicts, setConflicts] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const p = packages.find((x) => x.id === packageId);
    if (p) setBaseStr(String(p.price_cents / 100));
  }, [packageId, packages]);

  const base = parseEurosToCents(baseStr) ?? 0;
  const delivery = parseEurosToCents(deliveryStr) ?? 0;
  const discount = parseEurosToCents(discountStr) ?? 0;
  const totals = useMemo(
    () => computeTotals({ basePriceCents: base, deliveryFeeCents: delivery, discountCents: discount, depositCents: parseEurosToCents(depositStr) ?? 0 }),
    [base, delivery, discount, depositStr],
  );
  const suggested = suggestedDepositCents(totals.totalCents, depositPct);
  const depositCents = depositStr === "" ? suggested : (parseEurosToCents(depositStr) ?? 0);
  const finalTotals = computeTotals({ basePriceCents: base, deliveryFeeCents: delivery, discountCents: discount, depositCents });

  // Vérifie la disponibilité de chaque borne sur la période choisie.
  useEffect(() => {
    const startIso = localInputToIso(startLocal);
    const endIso = localInputToIso(endLocal);
    if (!startIso || !endIso) return;
    let cancelled = false;
    (async () => {
      const next: Record<string, number> = {};
      for (const b of activeBooths) {
        const { data } = await supabase.rpc("booth_conflicts", { p_booth: b.id, p_start: startIso, p_end: endIso, p_exclude: r.id });
        next[b.id] = ((data as unknown[]) ?? []).length;
      }
      if (!cancelled) {
        setConflicts(next);
        // Propose automatiquement la première borne libre si aucune n'est encore choisie.
        setBoothId((cur) => cur || activeBooths.find((b) => (next[b.id] ?? 0) === 0)?.id || "");
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startLocal, endLocal]);

  async function confirm() {
    const startIso = localInputToIso(startLocal);
    const endIso = localInputToIso(endLocal);
    if (!startIso || !endIso || endIso < startIso) { props.onError("Dates de location invalides."); return; }
    if (!boothId) { props.onError("Choisissez la borne à attribuer."); return; }
    if (!packageId) { props.onError("Choisissez la formule."); return; }
    if ((conflicts[boothId] ?? 0) > 0 && !force) { props.onError("Cette borne est en conflit sur ces dates : choisissez-en une autre ou cochez « forcer »."); return; }
    setBusy(true);
    const json = await props.callFunction("validate-reservation", {
      reservation_id: r.id,
      rental_start_at: startIso, rental_end_at: endIso,
      booth_id: boothId, package_id: packageId,
      base_price_cents: base, delivery_fee_cents: delivery, discount_cents: discount,
      deposit_amount_cents: depositCents,
      custom_message: message, force,
    });
    setBusy(false);
    if (json.ok) props.onDone("Réservation validée : contrat généré et e-mail envoyé au client.");
    else props.onError(json.error ?? "La validation a échoué.");
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Valider la réservation">
      <div className="modal">
        <h2>Valider {r.reservation_number}</h2>
        <p className="muted">Vérifiez et ajustez : ces valeurs figureront sur le contrat. Le serveur recalcule et re-vérifie tout avant validation.</p>
        <div className="grid-2">
          <label className="fld"><span>Début (retrait / installation)</span>
            <input type="datetime-local" value={startLocal} onChange={(e) => setStartLocal(e.target.value)} /></label>
          <label className="fld"><span>Fin (retour / reprise)</span>
            <input type="datetime-local" value={endLocal} onChange={(e) => setEndLocal(e.target.value)} /></label>
        </div>
        <div className="grid-2">
          <label className="fld"><span>Borne attribuée</span>
            <select value={boothId} onChange={(e) => setBoothId(e.target.value)}>
              <option value="">— choisir —</option>
              {activeBooths.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} {conflicts[b.id] ? `⚠ conflit (${conflicts[b.id]})` : "· libre"}
                </option>
              ))}
            </select></label>
          <label className="fld"><span>Formule</span>
            <select value={packageId} onChange={(e) => setPackageId(e.target.value)}>
              <option value="">— choisir —</option>
              {packages.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatEuros(p.price_cents)}</option>)}
            </select></label>
        </div>
        <div className="grid-2">
          <label className="fld"><span>Tarif de base (€)</span><input inputMode="decimal" value={baseStr} onChange={(e) => setBaseStr(e.target.value)} /></label>
          <label className="fld"><span>Livraison (€)</span><input inputMode="decimal" value={deliveryStr} onChange={(e) => setDeliveryStr(e.target.value)} /></label>
        </div>
        <div className="grid-2">
          <label className="fld"><span>Remise (€)</span><input inputMode="decimal" value={discountStr} onChange={(e) => setDiscountStr(e.target.value)} /></label>
          <label className="fld"><span>Acompte (€) <span className="hint">suggestion {depositPct} % : {formatEuros(suggested)}</span></span>
            <input inputMode="decimal" placeholder={(suggested / 100).toString()} value={depositStr} onChange={(e) => setDepositStr(e.target.value)} /></label>
        </div>
        <div className="summary-box" aria-live="polite">
          <dl>
            <dt>Total TTC</dt><dd><strong>{formatEuros(finalTotals.totalCents)}</strong></dd>
            <dt>Acompte</dt><dd>{formatEuros(depositCents)}</dd>
            <dt>Solde</dt><dd>{formatEuros(finalTotals.balanceCents)}</dd>
          </dl>
        </div>
        {(conflicts[boothId] ?? 0) > 0 && (
          <label className="check">
            <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />
            <span>Forcer malgré le conflit (à vos risques : sera tracé dans l'historique).</span>
          </label>
        )}
        <label className="fld"><span>Message personnalisé pour l'e-mail (facultatif)</span>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn btn-primary" disabled={busy} onClick={confirm}>
            {busy ? <><span className="loading" /> Validation…</> : "Confirmer : générer le contrat et envoyer l'e-mail"}
          </button>
          <button className="btn btn-ghost" onClick={props.onClose}>Fermer</button>
        </p>
      </div>
    </div>
  );
}

/* ── Fenêtre de refus ─────────────────────────────────────────── */
function RejectModal(props: { onClose: () => void; onConfirm: (message: string) => void }) {
  const [message, setMessage] = useState(
    "Bonjour,\n\nMerci pour votre demande. Malheureusement, je ne suis pas en mesure d'y donner suite sur ces dates.\n\nN'hésitez pas à me proposer d'autres dates : je vous répondrai avec plaisir.\n\nFranck — Franck G Photographie",
  );
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Refuser la demande">
      <div className="modal">
        <h2>Refuser la demande</h2>
        <p className="muted">Ce message sera envoyé au client par e-mail (aucun refus n'est envoyé automatiquement sans votre action).</p>
        <label className="fld"><span>Message au client</span>
          <textarea rows={8} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <p style={{ display: "flex", gap: 10 }}>
          <button className="btn btn-danger" onClick={() => props.onConfirm(message)}>Refuser et envoyer l'e-mail</button>
          <button className="btn btn-ghost" onClick={props.onClose}>Annuler</button>
        </p>
      </div>
    </div>
  );
}
