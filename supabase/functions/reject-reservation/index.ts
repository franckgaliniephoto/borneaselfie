// Edge Function administrateur : refuse une demande et envoie le message rédigé
// par l'administrateur. Aucun refus n'est jamais envoyé automatiquement.
import { json, preflight } from "../_shared/cors.ts";
import { loadSettings, requireAdmin, serviceClient } from "../_shared/helpers.ts";
import { emailRejected } from "../_shared/emails.ts";
import { sendEmail } from "../_shared/resend.ts";

Deno.serve(async (req) => {
  const pf = preflight(req);
  if (pf) return pf;
  if (req.method !== "POST") return json(req, { ok: false, error: "Méthode non autorisée." }, 405);

  const service = serviceClient();
  const admin = await requireAdmin(req, service);
  if (!admin) return json(req, { ok: false, error: "Accès refusé : administrateur non authentifié." }, 401);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json(req, { ok: false, error: "Requête illisible." }, 400); }
  const reservationId = String(body["reservation_id"] ?? "");
  const message = String(body["message"] ?? "").trim();
  if (!reservationId) return json(req, { ok: false, error: "reservation_id manquant." }, 400);

  const { data: rows, error } = await service
    .from("reservations")
    .update({ status: "rejected", rejected_at: new Date().toISOString() })
    .eq("id", reservationId)
    .in("status", ["pending", "to_check"])
    .select();
  if (error) return json(req, { ok: false, error: error.message }, 500);
  if (!rows || rows.length === 0) return json(req, { ok: false, error: "Ce dossier n'est pas (ou plus) en attente : refus impossible." }, 409);
  const reservation = rows[0];

  await service.from("reservation_status_history").insert({
    reservation_id: reservationId,
    previous_status: "pending",
    new_status: "rejected",
    changed_by: admin.email,
    reason: "Refus avec message personnalisé.",
  });

  const settings = await loadSettings(service);
  const mail = emailRejected(settings, reservation, message);
  const sent = await sendEmail({
    service, settings, to: reservation.customer_email,
    subject: mail.subject, html: mail.html,
    emailType: "reservation_rejected", reservationId,
  });

  return json(req, { ok: true, email_status: sent.ok ? "sent" : (sent.skipped ? "skipped" : `erreur : ${sent.error}`) });
});
