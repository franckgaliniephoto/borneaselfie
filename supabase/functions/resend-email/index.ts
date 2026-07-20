// Edge Function administrateur : renvoie l'e-mail « contrat » au client
// (pièce jointe régénérée depuis le stockage), avec journalisation des tentatives.
import { json, preflight } from "../_shared/cors.ts";
import { loadSettings, requireAdmin, serviceClient } from "../_shared/helpers.ts";
import { emailValidated } from "../_shared/emails.ts";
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
  if (!reservationId) return json(req, { ok: false, error: "reservation_id manquant." }, 400);

  const { data: reservation } = await service.from("reservations").select("*").eq("id", reservationId).maybeSingle();
  if (!reservation) return json(req, { ok: false, error: "Dossier introuvable." }, 404);
  const { data: contract } = await service
    .from("contracts").select("*").eq("reservation_id", reservationId)
    .order("version", { ascending: false }).limit(1).maybeSingle();
  if (!contract) return json(req, { ok: false, error: "Aucun contrat n'existe pour ce dossier : validez d'abord la réservation." }, 404);

  const { data: file, error: dlError } = await service.storage.from("contracts").download(contract.storage_path);
  if (dlError || !file) return json(req, { ok: false, error: "Contrat introuvable dans le stockage." }, 500);
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  const base64 = btoa(bin);

  const { count } = await service
    .from("email_logs").select("id", { count: "exact", head: true })
    .eq("reservation_id", reservationId).eq("email_type", "reservation_validated");

  const settings = await loadSettings(service);
  const mail = emailValidated(settings, reservation, "");
  const sent = await sendEmail({
    service, settings, to: reservation.customer_email,
    subject: mail.subject, html: mail.html,
    emailType: "reservation_validated",
    reservationId, contractId: contract.id,
    attachments: [{ filename: contract.file_name, content: base64 }],
    attemptCount: (count ?? 0) + 1,
  });
  if (sent.ok) {
    await service.from("contracts").update({ sent_at: new Date().toISOString(), email_status: "sent" }).eq("id", contract.id);
  }
  return json(req, { ok: sent.ok, error: sent.error, email_status: sent.ok ? "sent" : (sent.skipped ? "skipped" : "error") });
});
