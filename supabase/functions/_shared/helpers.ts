import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

/** Client « service » : contourne la RLS, réservé au serveur. */
export function serviceClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}

/** Vérifie le jeton utilisateur et le droit administrateur. Renvoie l'e-mail admin ou null. */
export async function requireAdmin(req: Request, service: SupabaseClient): Promise<{ email: string } | null> {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data, error } = await service.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: profile } = await service
    .from("admin_profiles")
    .select("active")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!profile?.active) return null;
  return { email: data.user.email ?? "admin" };
}

export async function loadSettings(service: SupabaseClient): Promise<Record<string, unknown>> {
  const { data } = await service.from("settings").select("*");
  const map: Record<string, unknown> = {};
  for (const row of (data ?? []) as { key: string; value: unknown }[]) map[row.key] = row.value;
  return map;
}

export function settingStr(s: Record<string, unknown>, key: string, fallback = ""): string {
  const v = s[key];
  return typeof v === "string" ? v : v == null ? fallback : String(v);
}
export function settingNum(s: Record<string, unknown>, key: string, fallback = 0): number {
  const n = Number(s[key]);
  return Number.isFinite(n) ? n : fallback;
}

const EUR = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });
export function euros(cents: number): string {
  return EUR.format((Number.isFinite(cents) ? cents : 0) / 100).replace(/\u202f/g, " ");
}

const D_FMT = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" });
const DT_FMT = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const T_FMT = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
export function frDate(iso: string): string { return D_FMT.format(new Date(iso)); }
export function frDateLong(iso: string): string { return DT_FMT.format(new Date(iso)); }
export function frTime(iso: string): string { return T_FMT.format(new Date(iso)).replace(":", "h"); }

/** "2026-09-12" + "08:00" -> ISO exact en heure de Paris (gère été/hiver). */
export function parisIso(dateStr: string, timeStr: string): string {
  const probe = new Date(`${dateStr}T12:00:00Z`);
  const part = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", timeZoneName: "shortOffset" })
    .formatToParts(probe).find((p) => p.type === "timeZoneName")?.value ?? "GMT+1";
  const m = /GMT([+-]\d+)/.exec(part);
  const off = m ? Number(m[1]) : 1;
  const sign = off >= 0 ? "+" : "-";
  return `${dateStr}T${timeStr}:00${sign}${String(Math.abs(off)).padStart(2, "0")}:00`;
}

/** Calcul de référence des montants — identique à src/lib/pricing.ts. */
export function computeTotals(base: number, delivery: number, discount: number, deposit: number) {
  const clamp = (v: number) => (Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
  const total = Math.max(clamp(base) + clamp(delivery) - clamp(discount), 0);
  const dep = Math.min(clamp(deposit), total);
  return { totalCents: total, depositCents: dep, balanceCents: total - dep };
}

export function sanitizeFilePart(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").toUpperCase();
}
export function buildContractFileName(lastName: string, firstName: string, isoDate: string): string {
  const nom = sanitizeFilePart(lastName) || "CLIENT";
  const prenom = sanitizeFilePart(firstName) || "X";
  const date = /^\d{4}-\d{2}-\d{2}/.test(isoDate) ? isoDate.slice(0, 10) : "0000-00-00";
  return `Contrat-Borne-Selfie-${nom}-${prenom}-${date}.pdf`;
}
