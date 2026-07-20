// Edge Function administrateur : valide une demande de façon IDEMPOTENTE.
// 1) authentifie l'administrateur ; 2) recalcule les montants côté serveur ;
// 3) re-vérifie la disponibilité de la borne ; 4) bascule le statut de façon
// atomique ; 5) génère le contrat PDF, le stocke, l'envoie par e-mail.
// Rejouer l'appel ne crée ni doublon de dossier, ni double e-mail intempestif.
import { json, preflight } from "../_shared/cors.ts";
import { buildContractFileName, computeTotals, loadSettings, requireAdmin, serviceClient, settingNum } from "../_shared/helpers.ts";
import { buildContractPdf } from "../_shared/contract-pdf.ts";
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

  const settings = await loadSettings(service);
  const { data: existing } = await service.from("reservations").select("*").eq("id", reservationId).maybeSingle();
  if (!existing) return json(req, { ok: false, error: "Dossier introuvable." }, 404);

  // ── Chemin « rejouer » : déjà validée -> on complète ce qui manque. ──
  if (existing.status === "validated") {
    const done = await ensureContractAndEmail(service, settings, existing, String(body["custom_message"] ?? ""), admin.email);
    return json(req, { ok: true, already_validated: true, ...done });
  }
  if (existing.status !== "pending" && existing.status !== "to_check") {
    return json(req, { ok: false, error: `Ce dossier est « ${existing.status} » : impossible de le valider.` }, 409);
  }

  // ── Données finales (recalculées et re-vérifiées côté serveur) ──────
  const rentalStart = String(body["rental_start_at"] ?? existing.rental_start_at);
  const rentalEnd = String(body["rental_end_at"] ?? existing.rental_end_at);
  if (new Date(rentalEnd) < new Date(rentalStart)) return json(req, { ok: false, error: "Dates de location incohérentes." }, 400);

  const boothId = String(body["booth_id"] ?? "");
  const packageId = String(body["package_id"] ?? existing.package_id ?? "");
  const { data: booth } = await service.from("booths").select("*").eq("id", boothId).eq("active", true).maybeSingle();
  if (!booth) return json(req, { ok: false, error: "Borne inconnue ou inactive." }, 400);
  const { data: pkg } = await service.from("packages").select("*").eq("id", packageId).maybeSingle();
  if (!pkg) return json(req, { ok: false, error: "Formule inconnue." }, 400);

  const force = body["force"] === true;
  const { data: conflicts } = await service.rpc("booth_conflicts", {
    p_booth: boothId, p_start: rentalStart, p_end: rentalEnd, p_exclude: reservationId,
  });
  if (((conflicts as unknown[]) ?? []).length > 0 && !force) {
    return json(req, { ok: false, error: "Conflit de disponibilité sur cette borne pour ces dates. Choisissez une autre borne ou forcez explicitement." }, 409);
  }

  const totals = computeTotals(
    Number(body["base_price_cents"] ?? pkg.price_cents),
    Number(body["delivery_fee_cents"] ?? existing.delivery_fee_cents),
    Number(body["discount_cents"] ?? existing.discount_cents),
    Number(body["deposit_amount_cents"] ?? 0),
  );

  // ── Bascule ATOMIQUE du statut (empêche toute double validation). ───
  const { data: updatedRows, error: updError } = await service
    .from("reservations")
    .update({
      status: "validated",
      validated_at: new Date().toISOString(),
      rental_start_at: rentalStart,
      rental_end_at: rentalEnd,
      booth_id: boothId,
      package_id: packageId,
      print_count: pkg.print_count,
      base_price_cents: Math.round(Number(body["base_price_cents"] ?? pkg.price_cents)),
      delivery_fee_cents: Math.round(Number(body["delivery_fee_cents"] ?? existing.delivery_fee_cents)),
      discount_cents: Math.round(Number(body["discount_cents"] ?? existing.discount_cents)),
      total_price_cents: totals.totalCents,
      deposit_amount_cents: totals.depositCents,
      balance_amount_cents: totals.balanceCents,
      security_deposit_amount_cents: settingNum(settings, "security_deposit_cents", 50000),
    })
    .eq("id", reservationId)
    .in("status", ["pending", "to_check"])
    .select();

  if (updError) {
    const msg = updError.message.includes("no_double_booking")
      ? "La base a refusé la validation : une réservation validée existe déjà sur cette borne pour ces dates."
      : `Validation refusée : ${updError.message}`;
    return json(req, { ok: false, error: msg }, 409);
  }
  if (!updatedRows || updatedRows.length === 0) {
    // Un autre appel vient de valider ce dossier : on bascule sur le chemin « rejouer ».
    const { data: fresh } = await service.from("reservations").select("*").eq("id", reservationId).single();
    const done = await ensureContractAndEmail(service, settings, fresh, String(body["custom_message"] ?? ""), admin.email);
    return json(req, { ok: true, already_validated: true, ...done });
  }
  const reservation = updatedRows[0];

  await service.from("reservation_status_history").insert({
    reservation_id: reservationId,
    previous_status: existing.status,
    new_status: "validated",
    changed_by: admin.email,
    reason: force ? "Validation FORCÉE malgré un conflit signalé." : "Validation.",
  });

  const done = await ensureContractAndEmail(service, settings, reservation, String(body["custom_message"] ?? ""), admin.email);
  return json(req, { ok: true, ...done });
});

/** Idempotent : génère le contrat s'il manque, envoie l'e-mail s'il n'est pas parti. */
async function ensureContractAndEmail(
  // deno-lint-ignore no-explicit-any
  service: any,
  settings: Record<string, unknown>,
  // deno-lint-ignore no-explicit-any
  reservation: any,
  customMessage: string,
  adminEmail: string,
): Promise<{ contract_file: string; email_status: string }> {
  const { data: booth } = await service.from("booths").select("name").eq("id", reservation.booth_id).maybeSingle();
  const { data: pkg } = await service.from("packages").select("name").eq("id", reservation.package_id).maybeSingle();

  const { data: last } = await service
    .from("contracts").select("*").eq("reservation_id", reservation.id)
    .order("version", { ascending: false }).limit(1).maybeSingle();

  let contract = last ?? null;
  if (!contract) {
    const pdfBytes = await buildContractPdf({
      reservation,
      boothName: booth?.name ?? "Spherik",
      packageName: pkg?.name ?? "Formule Spherik",
      settings,
    });
    const version = 1;
    const fileName = buildContractFileName(
      reservation.customer_last_name, reservation.customer_first_name,
      String(reservation.rental_start_at).slice(0, 10),
    );
    const path = `${reservation.id}/v${version}/${fileName}`;
    const { error: upError } = await service.storage.from("contracts")
      .upload(path, pdfBytes, { contentType: "application/pdf", upsert: true });
    if (upError) return { contract_file: "", email_status: `Erreur de stockage du contrat : ${upError.message}` };
    const { data: inserted } = await service.from("contracts").insert({
      reservation_id: reservation.id,
      contract_number: reservation.reservation_number,
      storage_path: path,
      file_name: fileName,
      version,
    }).select().single();
    contract = inserted;
  }

  if (contract && !contract.sent_at) {
    const { data: file } = await service.storage.from("contracts").download(contract.storage_path);
    let base64 = "";
    if (file) {
      const buf = new Uint8Array(await file.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      base64 = btoa(bin);
    }
    const mail = emailValidated(settings, reservation, customMessage);
    const sent = await sendEmail({
      service, settings,
      to: reservation.customer_email,
      subject: mail.subject, html: mail.html,
      emailType: "reservation_validated",
      reservationId: reservation.id,
      contractId: contract.id,
      attachments: base64 ? [{ filename: contract.file_name, content: base64 }] : undefined,
    });
    await service.from("contracts").update({
      sent_at: sent.ok ? new Date().toISOString() : null,
      email_status: sent.ok ? "sent" : (sent.skipped ? "skipped" : `error: ${sent.error}`),
    }).eq("id", contract.id);
    return { contract_file: contract.file_name, email_status: sent.ok ? "sent" : (sent.skipped ? "skipped (clé Resend absente)" : `erreur : ${sent.error}`) };
  }
  return { contract_file: contract?.file_name ?? "", email_status: contract?.email_status ?? "déjà envoyé" };
}
