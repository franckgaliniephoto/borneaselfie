import { euros, frDate, frDateLong, frTime, settingStr } from "./helpers.ts";

const ADMIN_BASE = "https://franckgaliniephoto.github.io/borneaselfie/#";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
function paragraphs(s: string): string {
  return esc(s).split(/\n{2,}/).map((p) => `<p style="margin:0 0 12px">${p.replace(/\n/g, "<br>")}</p>`).join("");
}

function layout(settings: Record<string, unknown>, title: string, inner: string): string {
  const company = settingStr(settings, "company_name", "Franck G Photographie");
  const phone = settingStr(settings, "company_phone");
  const email = settingStr(settings, "company_email");
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#faf9f6;font-family:Arial,Helvetica,sans-serif;color:#171b21">
  <div style="max-width:620px;margin:0 auto;padding:24px 16px">
    <div style="text-align:center;padding:10px 0 18px">
      <img src="https://franckgaliniephoto.github.io/borneaselfie/logo.png" width="84" height="84" alt="La Borne à Selfie" style="border-radius:50%">
      <div style="font-size:18px;font-weight:bold;margin-top:6px">${esc(company)}</div>
      <div style="font-size:12px;color:#4b5462;letter-spacing:2px;text-transform:uppercase">Borne à selfie · Tarn</div>
    </div>
    <div style="background:#ffffff;border:1px solid #e5e1d7;border-radius:14px;padding:22px">
      <h1 style="font-size:20px;margin:0 0 14px">${esc(title)}</h1>
      ${inner}
    </div>
    <p style="font-size:12px;color:#4b5462;text-align:center;margin-top:16px">
      ${esc(company)} · ${esc(phone)} · ${esc(email)}
    </p>
  </div></body></html>`;
}

interface ResLike {
  id: string; reservation_number: string;
  customer_first_name: string; customer_last_name: string; customer_email: string; customer_phone: string;
  event_type: string; event_location_name: string | null; event_city: string | null;
  rental_start_at: string; rental_end_at: string;
  delivery_required: boolean;
  total_price_cents: number; deposit_amount_cents: number; balance_amount_cents: number;
  public_notes?: string | null;
}

function summaryTable(r: ResLike, rows: [string, string][]): string {
  const all: [string, string][] = [
    ["Dossier", r.reservation_number],
    ["Événement", `${r.event_type}${r.event_city ? " · " + r.event_city : ""}`],
    ["Location", `du ${frDate(r.rental_start_at)} au ${frDate(r.rental_end_at)}`],
    ...rows,
  ];
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:12px 0">${all
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 8px;color:#4b5462;border-bottom:1px solid #eee">${esc(k)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee"><strong>${esc(v)}</strong></td></tr>`,
    )
    .join("")}</table>`;
}

/** E-mail n°1 — client : accusé de réception. */
export function emailRequestReceived(settings: Record<string, unknown>, r: ResLike) {
  const inner = `
    ${paragraphs(`Bonjour ${r.customer_first_name},\n\nVotre demande de réservation d'une borne à selfies Spherik a bien été reçue — merci !`)}
    ${summaryTable(r, [])}
    <p style="margin:0 0 12px"><strong>Important :</strong> cette demande ne vaut pas confirmation de réservation.
    Je vérifie la disponibilité et je reviens vers vous rapidement ; la réservation ne devient définitive
    qu'après validation de ma part (vous recevrez alors votre contrat).</p>
    ${paragraphs(`À très vite,\nFranck — ${settingStr(settings, "company_name", "Franck G Photographie")}`)}`;
  return {
    subject: `Demande reçue — ${r.reservation_number} · Borne à selfie`,
    html: layout(settings, "Votre demande est bien reçue", inner),
  };
}

/** E-mail n°2 — administrateur : nouvelle demande. */
export function emailAdminNewRequest(settings: Record<string, unknown>, r: ResLike) {
  const link = `${ADMIN_BASE}/admin/reservations/${r.id}`;
  const inner = `
    ${summaryTable(r, [
      ["Client", `${r.customer_first_name} ${r.customer_last_name}`],
      ["Contact", `${r.customer_email} · ${r.customer_phone}`],
      ["Livraison", r.delivery_required ? "Oui" : "Retrait au studio"],
    ])}
    <p style="text-align:center;margin:18px 0">
      <a href="${link}" style="background:#1f63e8;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold">Ouvrir la fiche pour valider ou refuser</a>
    </p>`;
  return {
    subject: `🆕 Nouvelle demande ${r.reservation_number} — ${r.customer_last_name} (${frDate(r.rental_start_at)})`,
    html: layout(settings, "Nouvelle demande de réservation", inner),
  };
}

/** E-mail n°3 — client : réservation validée + contrat en pièce jointe. */
export function emailValidated(settings: Record<string, unknown>, r: ResLike, customMessage: string) {
  const custom = customMessage.trim() ? paragraphs(customMessage) : "";
  const inner = `
    ${paragraphs(`Bonjour ${r.customer_first_name},\n\nBonne nouvelle : votre réservation est validée ! Vous trouverez votre contrat en pièce jointe de cet e-mail.`)}
    ${summaryTable(r, [
      ["Retrait / installation", `${frDateLong(r.rental_start_at)} à ${frTime(r.rental_start_at)}`],
      ["Retour / reprise", `${frDateLong(r.rental_end_at)}`],
      ["Total TTC", euros(r.total_price_cents)],
      ["Acompte à verser", euros(r.deposit_amount_cents)],
      ["Solde", euros(r.balance_amount_cents)],
    ])}
    <p style="margin:0 0 12px"><strong>Prochaines étapes :</strong> merci de me retourner le contrat signé
    (précédé de la mention « Lu et approuvé, bon pour accord ») accompagné de l'acompte et du chèque de caution.
    La réservation est confirmée à réception.</p>
    ${custom}
    ${paragraphs(`Merci de votre confiance,\nFranck — ${settingStr(settings, "company_name", "Franck G Photographie")}`)}`;
  return {
    subject: `Réservation validée ${r.reservation_number} — votre contrat`,
    html: layout(settings, "Votre réservation est validée 🎉", inner),
  };
}

/** E-mail n°4 — client : demande refusée (message rédigé par l'administrateur). */
export function emailRejected(settings: Record<string, unknown>, r: ResLike, message: string) {
  const inner = `
    ${paragraphs(message || `Bonjour ${r.customer_first_name},\n\nMerci pour votre demande. Malheureusement je ne peux pas y donner suite sur ces dates.`)}
    ${summaryTable(r, [])}`;
  return {
    subject: `Votre demande ${r.reservation_number} — Borne à selfie`,
    html: layout(settings, "Réponse à votre demande", inner),
  };
}
