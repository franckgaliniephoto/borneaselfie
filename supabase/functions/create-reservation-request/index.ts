// Edge Function publique : reçoit une demande de réservation depuis le site.
// Sécurité : validations strictes, anti-spam (honeypot + limitation de débit),
// numérotation atomique, aucune écriture directe du navigateur dans la base.
import { json, preflight } from "../_shared/cors.ts";
import { loadSettings, parisIso, serviceClient, settingStr } from "../_shared/helpers.ts";
import { emailAdminNewRequest, emailRequestReceived } from "../_shared/emails.ts";
import { sendEmail } from "../_shared/resend.ts";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^(\+33|0)\s?[1-9]([ .-]?\d{2}){4}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isWeekend(dateStr: string): boolean {
  const [y, m, d] = dateStr.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  return wd === 0 || wd === 6;
}

Deno.serve(async (req) => {
  const pf = preflight(req);
  if (pf) return pf;
  if (req.method !== "POST") return json(req, { ok: false, error: "Méthode non autorisée." }, 405);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json(req, { ok: false, error: "Requête illisible." }, 400); }
  const s = (k: string) => String(body[k] ?? "").trim();

  // Honeypot : un robot qui remplit ce champ est ignoré silencieusement.
  if (s("website")) return json(req, { ok: true, reservation_number: "BS-0000-0000" });

  const service = serviceClient();
  const settings = await loadSettings(service);

  // ── Limitation de débit : 3 demandes max / heure / e-mail ou IP ──
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const email = s("email").toLowerCase();
  const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await service
    .from("rate_limits")
    .select("id", { count: "exact", head: true })
    .gt("created_at", oneHourAgo)
    .or(`email.eq.${email},ip.eq.${ip || "aucune"}`);
  if ((count ?? 0) >= 3) {
    return json(req, { ok: false, error: "Trop de demandes envoyées en peu de temps. Merci de réessayer dans une heure, ou de me contacter directement." }, 429);
  }
  await service.from("rate_limits").insert({ ip, email });
  await service.from("rate_limits").delete().lt("created_at", new Date(Date.now() - 86_400_000).toISOString());

  // ── Validations serveur (jamais confiance au navigateur) ─────────
  const errors: string[] = [];
  for (const [k, label] of [
    ["last_name", "nom"], ["first_name", "prénom"], ["address", "adresse"], ["postal_code", "code postal"],
    ["city", "ville"], ["event_type", "type d'événement"], ["location_name", "lieu"], ["event_city", "ville du lieu"],
    ["rental_start_date", "début de location"], ["rental_end_date", "fin de location"],
  ] as const) {
    if (!s(k)) errors.push(`Le champ « ${label} » est obligatoire.`);
  }
  if (!EMAIL_RE.test(email)) errors.push("Adresse e-mail invalide.");
  if (!PHONE_RE.test(s("phone"))) errors.push("Numéro de téléphone français invalide.");
  const start = s("rental_start_date");
  const end = s("rental_end_date");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
  if (!DATE_RE.test(start) || !DATE_RE.test(end)) errors.push("Dates de location invalides.");
  else {
    if (end < start) errors.push("La fin de location doit être postérieure au début.");
    if (start < today) errors.push("La date de début est déjà passée.");
  }
  if (body["consent_privacy"] !== true) errors.push("L'acceptation de la politique de confidentialité est obligatoire.");
  if (body["consent_accuracy"] !== true) errors.push("La confirmation d'exactitude des informations est obligatoire.");

  const packageId = s("package_id");
  const { data: pkg } = await service.from("packages").select("*").eq("id", packageId).eq("active", true).maybeSingle();
  if (!pkg) errors.push("Formule inconnue ou inactive.");
  else if (pkg.weekday_only && (isWeekend(start) || isWeekend(end))) {
    errors.push("Cette formule « demi-journée » n'est proposée qu'en semaine (du lundi au vendredi).");
  }
  if (errors.length) return json(req, { ok: false, error: errors.join(" ") }, 400);

  // ── Création du dossier ───────────────────────────────────────────
  const { data: numData, error: numError } = await service.rpc("next_reservation_number");
  if (numError || !numData) return json(req, { ok: false, error: "Numérotation du dossier impossible. Merci de réessayer." }, 500);
  const reservationNumber = numData as string;

  const deliveryRequired = s("delivery") === "yes";
  const deliveryInstructions = deliveryRequired
    ? [
        s("delivery_access") && `Accès : ${s("delivery_access")}`,
        s("delivery_floor") && `Étage : ${s("delivery_floor")}`,
        s("delivery_elevator") && `Ascenseur : ${s("delivery_elevator")}`,
        s("delivery_hours") && `Horaires : ${s("delivery_hours")}`,
        s("delivery_notes") && `Observations : ${s("delivery_notes")}`,
      ].filter(Boolean).join(" — ")
    : null;

  const insert = {
    reservation_number: reservationNumber,
    status: "pending",
    customer_last_name: s("last_name"),
    customer_first_name: s("first_name"),
    customer_address: s("address"),
    customer_postal_code: s("postal_code"),
    customer_city: s("city"),
    customer_phone: s("phone"),
    customer_email: email,
    event_type: s("event_type") === "Autre" && s("event_type_other") ? `Autre — ${s("event_type_other")}` : s("event_type"),
    event_type_other: s("event_type_other") || null,
    guest_count: Number(s("guest_count")) || null,
    event_location_name: s("location_name"),
    event_address: s("event_address") || null,
    event_postal_code: s("event_postal_code") || null,
    event_city: s("event_city"),
    event_start_at: DATE_RE.test(s("event_date")) ? parisIso(s("event_date"), "08:00") : null,
    rental_start_at: parisIso(start, "08:00"),
    rental_end_at: parisIso(end, "23:00"),
    delivery_required: deliveryRequired,
    delivery_address: deliveryRequired ? (s("delivery_address") || null) : null,
    delivery_instructions: deliveryInstructions,
    on_site_contact: deliveryRequired ? (s("delivery_contact") || null) : null,
    package_id: packageId,
    print_count: pkg!.print_count,
    base_price_cents: pkg!.price_cents,
    total_price_cents: pkg!.price_cents,
    deposit_amount_cents: 0,
    balance_amount_cents: pkg!.price_cents,
    public_notes: s("extra_info") || null,
    consent_privacy: true,
    consent_marketing: body["consent_marketing"] === true,
  };
  const { data: created, error: insError } = await service.from("reservations").insert(insert).select().single();
  if (insError || !created) {
    return json(req, { ok: false, error: "Enregistrement impossible pour le moment. Merci de réessayer." }, 500);
  }

  // ── E-mails (leur échec n'annule jamais la demande) ───────────────
  const m1 = emailRequestReceived(settings, created);
  await sendEmail({ service, settings, to: created.customer_email, subject: m1.subject, html: m1.html, emailType: "request_received_client", reservationId: created.id });
  const adminEmail = settingStr(settings, "admin_email", "franckgalinie.photo@gmail.com");
  const m2 = emailAdminNewRequest(settings, created);
  await sendEmail({ service, settings, to: adminEmail, subject: m2.subject, html: m2.html, emailType: "request_received_admin", reservationId: created.id });

  return json(req, { ok: true, reservation_number: reservationNumber });
});
