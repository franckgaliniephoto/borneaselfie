import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

/** Client unique. Si la configuration manque, l'application affiche un écran d'aide au lieu de planter. */
export const supabase: SupabaseClient = createClient(
  url ?? "https://non-configure.supabase.co",
  anonKey ?? "cle-manquante",
);

export function functionsUrl(name: string): string {
  const base = (url ?? "").replace(/\/$/, "");
  return `${base}/functions/v1/${name}`;
}
