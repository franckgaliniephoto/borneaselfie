import { useEffect, useState } from "react";
import { formatEuros, parseEurosToCents } from "../../lib/format";
import { supabase } from "../../lib/supabase";
import type { Booth, Package } from "../../lib/types";

/** Réglages « métier » modifiables sans toucher au code. */
const MONEY_KEYS = ["delivery_fee_cents", "security_deposit_cents"] as const;
const NUMBER_KEYS = ["gallery_delay_days", "retention_months", "buffer_hours", "deposit_percent_default"] as const;
const TEXT_KEYS = [
  "admin_email", "company_name", "company_address", "company_phone", "company_email",
  "signature_city", "bank_details", "return_window_label", "email_from",
] as const;

const LABELS: Record<string, string> = {
  admin_email: "E-mail de notification (nouvelles demandes)",
  company_name: "Nom de l'entreprise (contrat & e-mails)",
  company_address: "Adresse (contrat)",
  company_phone: "Téléphone (contrat)",
  company_email: "E-mail (contrat)",
  signature_city: "Ville de signature (« Fait à … »)",
  bank_details: "Coordonnées bancaires (pied de page du contrat)",
  return_window_label: "Créneau de retour (ex. « 9h & 12h »)",
  email_from: "Expéditeur des e-mails (après vérification du domaine Resend)",
  delivery_fee_cents: "Tarif de livraison par défaut",
  security_deposit_cents: "Caution (chèque)",
  gallery_delay_days: "Délai galerie privée (jours ouvrés)",
  retention_months: "Conservation des fichiers (mois)",
  buffer_hours: "Battement entre deux locations (heures)",
  deposit_percent_default: "Acompte suggéré (%)",
};

export default function SettingsPage() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [booths, setBooths] = useState<Booth[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function load() {
    supabase.from("settings").select("*").then(({ data }) => {
      const v: Record<string, string> = {};
      for (const row of (data as { key: string; value: unknown }[]) ?? []) {
        const raw = row.value;
        if (MONEY_KEYS.includes(row.key as (typeof MONEY_KEYS)[number])) v[row.key] = String(Number(raw) / 100);
        else v[row.key] = typeof raw === "string" ? raw : String(raw);
      }
      setValues(v);
    });
    supabase.from("booths").select("*").order("name").then(({ data }) => setBooths((data as Booth[]) ?? []));
    supabase.from("packages").select("*").order("price_cents").then(({ data }) => setPackages((data as Package[]) ?? []));
  }
  useEffect(load, []);

  async function saveSettings() {
    const rows = [];
    for (const k of TEXT_KEYS) if (k in values) rows.push({ key: k, value: JSON.stringify(values[k]) });
    for (const k of NUMBER_KEYS) if (k in values) rows.push({ key: k, value: String(Number(values[k]) || 0) });
    for (const k of MONEY_KEYS) if (k in values) rows.push({ key: k, value: String(parseEurosToCents(values[k]) ?? 0) });
    const { error } = await supabase.from("settings").upsert(rows.map((r) => ({ key: r.key, value: JSON.parse(r.value) })));
    setNotice(error ? { kind: "error", text: error.message } : { kind: "ok", text: "Réglages enregistrés." });
  }

  async function saveBooth(b: Booth) {
    const { error } = await supabase.from("booths").update({ name: b.name, active: b.active, description: b.description }).eq("id", b.id);
    setNotice(error ? { kind: "error", text: error.message } : { kind: "ok", text: `Borne « ${b.name} » enregistrée.` });
  }
  async function addBooth() {
    const name = window.prompt("Nom de la nouvelle borne :", `Sphérik ${booths.length + 1}`);
    if (!name) return;
    const { error } = await supabase.from("booths").insert({ name, model: "SPHERIK" });
    if (!error) load();
  }

  async function savePackage(p: Package, priceStr: string) {
    const price = parseEurosToCents(priceStr);
    if (price === null) { setNotice({ kind: "error", text: "Prix invalide pour la formule." }); return; }
    const { error } = await supabase.from("packages").update({
      name: p.name, description: p.description, price_cents: price,
      print_count: p.print_count, weekday_only: p.weekday_only, active: p.active,
    }).eq("id", p.id);
    setNotice(error ? { kind: "error", text: error.message } : { kind: "ok", text: `Formule « ${p.name} » enregistrée.` });
    if (!error) load();
  }
  async function addPackage() {
    const name = window.prompt("Nom de la nouvelle formule :");
    if (!name) return;
    const { error } = await supabase.from("packages").insert({ name, booth_model: "SPHERIK", price_cents: 0, print_count: 0 });
    if (!error) load();
  }

  return (
    <>
      <h1 style={{ fontSize: "1.9rem" }}>Réglages</h1>
      {notice && <p className={`notice ${notice.kind}`}>{notice.text}</p>}

      <section className="card">
        <h3>Paramètres généraux</h3>
        <div className="grid-2">
          {TEXT_KEYS.map((k) => (
            <label className="fld" key={k}><span>{LABELS[k]}</span>
              <input value={values[k] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} /></label>
          ))}
          {MONEY_KEYS.map((k) => (
            <label className="fld" key={k}><span>{LABELS[k]} (€)</span>
              <input inputMode="decimal" value={values[k] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} /></label>
          ))}
          {NUMBER_KEYS.map((k) => (
            <label className="fld" key={k}><span>{LABELS[k]}</span>
              <input type="number" value={values[k] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))} /></label>
          ))}
        </div>
        <button className="btn btn-ink" onClick={saveSettings}>Enregistrer les réglages</button>
      </section>

      <section className="card">
        <h3>Bornes ({booths.filter((b) => b.active).length} actives)</h3>
        <p className="muted">Le calendrier public affiche « Complet » quand toutes les bornes actives sont réservées.</p>
        {booths.map((b) => (
          <p key={b.id} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <input style={{ maxWidth: 220 }} value={b.name}
              onChange={(e) => setBooths((all) => all.map((x) => (x.id === b.id ? { ...x, name: e.target.value } : x)))} />
            <label className="check" style={{ margin: 0 }}>
              <input type="checkbox" checked={b.active}
                onChange={(e) => setBooths((all) => all.map((x) => (x.id === b.id ? { ...x, active: e.target.checked } : x)))} />
              <span>active</span>
            </label>
            <button className="btn btn-ghost btn-sm" onClick={() => saveBooth(booths.find((x) => x.id === b.id)!)}>Enregistrer</button>
          </p>
        ))}
        <button className="btn btn-ghost btn-sm" onClick={addBooth}>+ Ajouter une borne</button>
      </section>

      <section className="card">
        <h3>Formules</h3>
        {packages.map((p) => (
          <PackageEditor key={p.id} pkg={p} onSave={savePackage}
            onChange={(np) => setPackages((all) => all.map((x) => (x.id === np.id ? np : x)))} />
        ))}
        <button className="btn btn-ghost btn-sm" onClick={addPackage}>+ Ajouter une formule</button>
      </section>
    </>
  );
}

function PackageEditor({ pkg, onChange, onSave }: {
  pkg: Package; onChange: (p: Package) => void; onSave: (p: Package, priceStr: string) => void;
}) {
  const [priceStr, setPriceStr] = useState(String(pkg.price_cents / 100));
  return (
    <fieldset>
      <legend>{pkg.name} — {formatEuros(pkg.price_cents)}</legend>
      <div className="grid-2">
        <label className="fld"><span>Nom</span>
          <input value={pkg.name} onChange={(e) => onChange({ ...pkg, name: e.target.value })} /></label>
        <label className="fld"><span>Prix TTC (€)</span>
          <input inputMode="decimal" value={priceStr} onChange={(e) => setPriceStr(e.target.value)} /></label>
      </div>
      <div className="grid-2">
        <label className="fld"><span>Tirages inclus</span>
          <input type="number" value={pkg.print_count} onChange={(e) => onChange({ ...pkg, print_count: Number(e.target.value) || 0 })} /></label>
        <span>
          <label className="check"><input type="checkbox" checked={pkg.weekday_only}
            onChange={(e) => onChange({ ...pkg, weekday_only: e.target.checked })} /><span>En semaine uniquement (lun–ven)</span></label>
          <label className="check"><input type="checkbox" checked={pkg.active}
            onChange={(e) => onChange({ ...pkg, active: e.target.checked })} /><span>Visible sur le site</span></label>
        </span>
      </div>
      <label className="fld"><span>Description (site public)</span>
        <textarea value={pkg.description ?? ""} onChange={(e) => onChange({ ...pkg, description: e.target.value })} /></label>
      <button className="btn btn-ghost btn-sm" onClick={() => onSave(pkg, priceStr)}>Enregistrer cette formule</button>
    </fieldset>
  );
}
