import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { settingStr } from "./helpers.ts";

export interface Attachment { filename: string; content: string; } // content = base64

export async function sendEmail(opts: {
  service: SupabaseClient;
  settings: Record<string, unknown>;
  to: string;
  subject: string;
  html: string;
  emailType: string;
  reservationId?: string | null;
  contractId?: string | null;
  attachments?: Attachment[];
  attemptCount?: number;
}): Promise<{ ok: boolean; skipped?: boolean; providerId?: string; error?: string }> {
  const { service, settings } = opts;
  const apiKey = Deno.env.get("RESEND_API_KEY") ?? "";
  const from = settingStr(settings, "email_from", "Franck G Photographie <onboarding@resend.dev>");
  const replyTo = settingStr(settings, "company_email", "franckgalinie.photo@gmail.com");

  const log = async (status: string, providerId?: string, error?: string) => {
    await service.from("email_logs").insert({
      reservation_id: opts.reservationId ?? null,
      contract_id: opts.contractId ?? null,
      email_type: opts.emailType,
      recipient: opts.to,
      provider_id: providerId ?? null,
      status,
      error_message: error ?? null,
      attempt_count: opts.attemptCount ?? 1,
      sent_at: status === "sent" ? new Date().toISOString() : null,
    });
  };

  if (!apiKey) {
    // Pas de clé Resend : on n'échoue pas la réservation, on trace simplement.
    await log("skipped", undefined, "RESEND_API_KEY absente : e-mail non envoyé.");
    return { ok: false, skipped: true, error: "RESEND_API_KEY absente" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [opts.to],
        reply_to: replyTo,
        subject: opts.subject,
        html: opts.html,
        attachments: opts.attachments,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = typeof body?.message === "string" ? body.message : `Resend HTTP ${res.status}`;
      await log("error", undefined, msg);
      return { ok: false, error: msg };
    }
    await log("sent", body?.id);
    return { ok: true, providerId: body?.id };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Erreur réseau Resend";
    await log("error", undefined, msg);
    return { ok: false, error: msg };
  }
}
