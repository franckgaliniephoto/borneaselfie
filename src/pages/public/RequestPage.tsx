import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { EVENT_TYPES } from "../../lib/constants";
import { isPastDateString, weekdayOnlyAllows } from "../../lib/dates";
import { formatEuros } from "../../lib/format";
import { functionsUrl, isSupabaseConfigured, supabase } from "../../lib/supabase";
import type { Package } from "../../lib/types";

const STEPS = ["Coordonnées", "Événement", "Formule", "Livraison", "Vérification"] as const;

interface FormState {
  last_name: string; first_name: string; address: string; postal_code: string; city: string;
  phone: string; email: string;
  event_type: string; event_type_other: string; guest_count: string; location_name: string;
  event_address: string; event_postal_code: string; event_city: string;
  event_date: string; rental_start_date: string; rental_end_date: string; extra_info: string;
  package_id: string;
  delivery: "" | "yes" | "no";
  delivery_address: string; delivery_access: string; delivery_floor: string;
  delivery_elevator: "" | "oui" | "non"; delivery_hours: string; delivery_contact: string; delivery_notes: string;
  consent_accuracy: boolean; consent_privacy: boolean; consent_marketing: boolean;
  website: string; // honeypot — doit rester vide
}

const EMPTY: FormState = {
  last_name: "", first_name: "", address: "", postal_code: "", city: "", phone: "", email: "",
  event_type: "", event_type_other: "", guest_count: "", location_name: "",
  event_address: "", event_postal_code: "", event_city: "",
  event_date: "", rental_start_date: "", rental_end_date: "", extra_info: "",
  package_id: "", delivery: "", delivery_address: "", delivery_access: "", delivery_floor: "",
  delivery_elevator: "", delivery_hours: "", delivery_contact: "", delivery_notes: "",
  consent_accuracy: false, consent_privacy: false, consent_marketing: false, website: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^(\+33|0)\s?[1-9]([ .-]?\d{2}){4}$/;

export default function RequestPage() {
  const [step, setStep] = useState(0);
  const [f, setF] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [packages, setPackages] = useState<Package[]>([]);
  const [periodFull, setPeriodFull] = useState<boolean | null>(null);
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [result, setResult] = useState<{ number: string } | null>(null);
  const sentOnce = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.from("packages").select("*").eq("active", true).order("price_cents")
      .then(({ data }) => setPackages((data as Package[]) ?? []));
  }, []);

  // Vérification indicative de la disponibilité (jours « Complet ») sur la période choisie.
  useEffect(() => {
    setPeriodFull(null);
    const { rental_start_date: s, rental_end_date: e } = f;
    if (!isSupabaseConfigured || !s || !e || e < s) return;
    supabase.rpc("get_full_days", { p_from: s, p_to: e }).then(({ data, error }) => {
      if (!error) setPeriodFull(((data as unknown[]) ?? []).length > 0);
    });
  }, [f.rental_start_date, f.rental_end_date]);

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === f.package_id) ?? null,
    [packages, f.package_id],
  );

  const set = (k: keyof FormState) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const t = e.target;
    const v = t instanceof HTMLInputElement && t.type === "checkbox" ? t.checked : t.value;
    setF((prev) => ({ ...prev, [k]: v }));
  };

  function validateStep(i: number): boolean {
    const err: Record<string, string> = {};
    const req = (k: keyof FormState, label: string) => {
      if (!String(f[k]).trim()) err[k] = `${label} : champ obligatoire.`;
    };
    if (i === 0) {
      req("last_name", "Nom"); req("first_name", "Prénom"); req("address", "Adresse");
      req("postal_code", "Code postal"); req("city", "Ville");
      if (!PHONE_RE.test(f.phone.trim())) err.phone = "Numéro de téléphone français invalide (ex. 06 12 34 56 78).";
      if (!EMAIL_RE.test(f.email.trim())) err.email = "Adresse e-mail invalide.";
    }
    if (i === 1) {
      req("event_type", "Type d'événement");
      if (f.event_type === "Autre" && !f.event_type_other.trim()) err.event_type_other = "Merci de préciser le type d'événement.";
      req("location_name", "Nom du lieu"); req("event_city", "Ville du lieu");
      req("event_date", "Date de l'événement"); req("rental_start_date", "Début de location"); req("rental_end_date", "Fin de location");
      for (const k of ["event_date", "rental_start_date", "rental_end_date"] as const) {
        if (f[k] && isPastDateString(f[k])) err[k] = "Cette date est déjà passée.";
      }
      if (f.rental_start_date && f.rental_end_date && f.rental_end_date < f.rental_start_date) {
        err.rental_end_date = "La fin de location doit être après le début.";
      }
    }
    if (i === 2) {
      if (!f.package_id) err.package_id = "Merci de choisir une formule.";
      if (selectedPackage?.weekday_only && f.rental_start_date && f.rental_end_date &&
        !weekdayOnlyAllows(f.rental_start_date, f.rental_end_date)) {
        err.package_id = "Cette formule « demi-journée » n'est proposée qu'en semaine (du lundi au vendredi).";
      }
    }
    if (i === 3) {
      if (!f.delivery) err.delivery = "Merci de choisir livraison ou retrait au studio.";
    }
    if (i === 4) {
      if (!f.consent_accuracy) err.consent_accuracy = "Merci de confirmer l'exactitude des informations.";
      if (!f.consent_privacy) err.consent_privacy = "L'acceptation de la politique de confidentialité est obligatoire.";
    }
    setErrors(err);
    return Object.keys(err).length === 0;
  }

  function next() {
    if (validateStep(step)) {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
      topRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }
  function back() { setStep((s) => Math.max(s - 1, 0)); }

  async function submit() {
    if (!validateStep(4) || sending || sentOnce.current) return;
    setSending(true);
    setServerError("");
    try {
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";
      const res = await fetch(functionsUrl("create-reservation-request"), {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${anonKey}` },
        body: JSON.stringify(f),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setServerError(json.error ?? "L'envoi a échoué. Merci de réessayer dans quelques instants.");
      } else {
        sentOnce.current = true; // idempotence côté navigateur : pas de double envoi
        setResult({ number: json.reservation_number });
        topRef.current?.scrollIntoView({ behavior: "smooth" });
      }
    } catch {
      setServerError("Connexion impossible. Vérifiez votre réseau puis réessayez.");
    } finally {
      setSending(false);
    }
  }

  const fld = (k: keyof FormState, label: string, input: React.ReactNode, hint?: string) => (
    <label className={`fld${errors[k] ? " invalid" : ""}`}>
      <span>
        {label} {hint && <span className="hint">— {hint}</span>}
      </span>
      {input}
      {errors[k] && <span className="fld-error" role="alert">{errors[k]}</span>}
    </label>
  );

  if (result) {
    return (
      <div className="container narrow section" ref={topRef}>
        <div className="card" style={{ textAlign: "center", padding: 36 }}>
          <div className="success-ring" role="img" aria-label="Demande envoyée" />
          <h1 style={{ fontSize: "1.8rem" }}>Votre demande est bien envoyée</h1>
          <p>
            Numéro de dossier : <strong className="mono">{result.number}</strong>
          </p>
          <p className="muted">
            Un e-mail de confirmation vient de vous être adressé. Je reviens vers vous rapidement
            pour valider (ou non) la disponibilité. <strong>Cette demande ne vaut pas confirmation
            de réservation</strong> : la réservation devient définitive uniquement après validation
            par Franck G Photographie.
          </p>
          <Link className="btn btn-primary" to="/">Retour à l'accueil</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container narrow section" ref={topRef}>
      <p className="eyebrow">Réservation</p>
      <h1>Demander la réservation d'une borne à selfies</h1>
      <p className="notice info">
        Cette demande ne vaut pas confirmation de réservation. La réservation devient définitive
        uniquement après validation par Franck G Photographie.
      </p>

      <div className="stepper" role="list" aria-label="Étapes du formulaire">
        {STEPS.map((s, i) => (
          <span key={s} role="listitem" className={`step-dot${i === step ? " current" : ""}${i < step ? " done" : ""}`}>
            <i aria-hidden="true">{i < step ? "✔" : i + 1}</i> {s}
          </span>
        ))}
      </div>

      <form onSubmit={(e) => e.preventDefault()} noValidate>
        {/* Honeypot anti-spam : invisible pour les humains, rempli par les robots. */}
        <label className="honeypot" aria-hidden="true">
          Ne pas remplir ce champ
          <input type="text" tabIndex={-1} autoComplete="off" value={f.website} onChange={set("website")} />
        </label>

        {step === 0 && (
          <fieldset>
            <legend>Vos coordonnées</legend>
            <div className="grid-2">
              {fld("last_name", "Nom *", <input type="text" autoComplete="family-name" value={f.last_name} onChange={set("last_name")} />)}
              {fld("first_name", "Prénom *", <input type="text" autoComplete="given-name" value={f.first_name} onChange={set("first_name")} />)}
            </div>
            {fld("address", "Adresse complète *", <input type="text" autoComplete="street-address" value={f.address} onChange={set("address")} />, "nécessaire pour établir le contrat")}
            <div className="grid-2">
              {fld("postal_code", "Code postal *", <input type="text" inputMode="numeric" autoComplete="postal-code" value={f.postal_code} onChange={set("postal_code")} />)}
              {fld("city", "Ville *", <input type="text" autoComplete="address-level2" value={f.city} onChange={set("city")} />)}
            </div>
            <div className="grid-2">
              {fld("phone", "Téléphone *", <input type="tel" autoComplete="tel" placeholder="06 12 34 56 78" value={f.phone} onChange={set("phone")} />)}
              {fld("email", "Adresse e-mail *", <input type="email" autoComplete="email" value={f.email} onChange={set("email")} />)}
            </div>
          </fieldset>
        )}

        {step === 1 && (
          <fieldset>
            <legend>Votre événement</legend>
            <div className="grid-2">
              {fld("event_type", "Type d'événement *",
                <select value={f.event_type} onChange={set("event_type")}>
                  <option value="">— Choisir —</option>
                  {EVENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>)}
              {f.event_type === "Autre"
                ? fld("event_type_other", "Précisez *", <input type="text" value={f.event_type_other} onChange={set("event_type_other")} />)
                : fld("guest_count", "Nombre approximatif de personnes", <input type="number" min={1} value={f.guest_count} onChange={set("guest_count")} />)}
            </div>
            {f.event_type === "Autre" &&
              fld("guest_count", "Nombre approximatif de personnes", <input type="number" min={1} value={f.guest_count} onChange={set("guest_count")} />)}
            <div className="grid-2">
              {fld("event_date", "Date de l'événement *", <input type="date" value={f.event_date} onChange={set("event_date")} />)}
              <span />
            </div>
            <div className="grid-2">
              {fld("rental_start_date", "Début de location *", <input type="date" value={f.rental_start_date} onChange={set("rental_start_date")} />)}
              {fld("rental_end_date", "Fin de location *", <input type="date" value={f.rental_end_date} onChange={set("rental_end_date")} />)}
            </div>
            {periodFull === true && (
              <p className="notice warn">
                Sur cette période, le calendrier affiche « Complet » (les 3 bornes semblent
                réservées). Vous pouvez tout de même envoyer votre demande : je vous confirmerai la
                disponibilité réelle.
              </p>
            )}
            {periodFull === false && <p className="notice ok">Cette période semble disponible (sous réserve de validation).</p>}
            {fld("location_name", "Nom du lieu de réception *", <input type="text" value={f.location_name} onChange={set("location_name")} />)}
            {fld("event_address", "Adresse du lieu", <input type="text" value={f.event_address} onChange={set("event_address")} />)}
            <div className="grid-2">
              {fld("event_postal_code", "Code postal du lieu", <input type="text" inputMode="numeric" value={f.event_postal_code} onChange={set("event_postal_code")} />)}
              {fld("event_city", "Ville du lieu *", <input type="text" value={f.event_city} onChange={set("event_city")} />)}
            </div>
            {fld("extra_info", "Informations complémentaires", <textarea value={f.extra_info} onChange={set("extra_info")} />)}
          </fieldset>
        )}

        {step === 2 && (
          <fieldset>
            <legend>Borne Spherik &amp; formule</legend>
            <p className="muted">
              Mes trois bornes sont identiques (modèle Spherik) : vous n'avez donc qu'une formule à
              choisir, j'attribue la borne au moment de la validation.
            </p>
            {errors.package_id && <p className="fld-error" role="alert">{errors.package_id}</p>}
            <div className="grid-2">
              {packages.map((p) => {
                const blocked = p.weekday_only && f.rental_start_date && f.rental_end_date &&
                  !weekdayOnlyAllows(f.rental_start_date, f.rental_end_date);
                return (
                  <label key={p.id} className="card" style={{ cursor: blocked ? "not-allowed" : "pointer", opacity: blocked ? 0.55 : 1 }}>
                    <span className="check" style={{ margin: 0 }}>
                      <input type="radio" name="package" disabled={!!blocked} checked={f.package_id === p.id}
                        onChange={() => setF((prev) => ({ ...prev, package_id: p.id }))} />
                      <span>
                        <strong>{p.name}</strong> — {formatEuros(p.price_cents)} TTC
                        <br />
                        <span className="muted" style={{ fontSize: "0.88rem" }}>
                          {p.print_count} tirages{p.unlimited_photos ? " · prises de vue illimitées" : ""}
                          {p.weekday_only ? " · en semaine uniquement" : ""}
                          {blocked ? " (indisponible sur vos dates)" : ""}
                        </span>
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {packages.length === 0 && <p className="notice warn">Les formules ne sont pas encore chargées.</p>}
          </fieldset>
        )}

        {step === 3 && (
          <fieldset>
            <legend>Livraison ou retrait</legend>
            <p><strong>Souhaitez-vous la livraison, l'installation et la reprise de la borne ?</strong></p>
            {errors.delivery && <p className="fld-error" role="alert">{errors.delivery}</p>}
            <label className="check">
              <input type="radio" name="delivery" checked={f.delivery === "yes"} onChange={() => setF((p) => ({ ...p, delivery: "yes" }))} />
              <span>Oui — livraison, installation et reprise sur place</span>
            </label>
            <label className="check">
              <input type="radio" name="delivery" checked={f.delivery === "no"} onChange={() => setF((p) => ({ ...p, delivery: "no" }))} />
              <span>Non — retrait au studio (Saint-Juéry)</span>
            </label>
            {f.delivery === "yes" && (
              <div style={{ marginTop: 12 }}>
                {fld("delivery_address", "Adresse de livraison", <input type="text" value={f.delivery_address} onChange={set("delivery_address")} />, "si différente du lieu de l'événement")}
                {fld("delivery_access", "Informations d'accès", <input type="text" value={f.delivery_access} onChange={set("delivery_access")} />)}
                <div className="grid-2">
                  {fld("delivery_floor", "Étage", <input type="text" value={f.delivery_floor} onChange={set("delivery_floor")} />)}
                  {fld("delivery_elevator", "Ascenseur",
                    <select value={f.delivery_elevator} onChange={set("delivery_elevator")}>
                      <option value="">—</option><option value="oui">Oui</option><option value="non">Non</option>
                    </select>)}
                </div>
                <div className="grid-2">
                  {fld("delivery_hours", "Contraintes horaires", <input type="text" value={f.delivery_hours} onChange={set("delivery_hours")} />)}
                  {fld("delivery_contact", "Contact sur place", <input type="text" value={f.delivery_contact} onChange={set("delivery_contact")} />, "nom et téléphone")}
                </div>
                {fld("delivery_notes", "Observations", <textarea value={f.delivery_notes} onChange={set("delivery_notes")} />)}
                <p className="muted" style={{ fontSize: "0.9rem" }}>
                  Le tarif de livraison vous sera confirmé lors de la validation, selon la distance.
                </p>
              </div>
            )}
          </fieldset>
        )}

        {step === 4 && (
          <>
            <fieldset>
              <legend>Récapitulatif de votre demande</legend>
              <div className="summary-box">
                <dl>
                  <dt>Client</dt><dd>{f.first_name} {f.last_name} — {f.email} — {f.phone}</dd>
                  <dt>Événement</dt>
                  <dd>{f.event_type === "Autre" ? f.event_type_other : f.event_type} · {f.location_name} ({f.event_city})</dd>
                  <dt>Location</dt><dd>du {f.rental_start_date} au {f.rental_end_date}</dd>
                  <dt>Formule</dt>
                  <dd>{selectedPackage ? `${selectedPackage.name} — ${formatEuros(selectedPackage.price_cents)} TTC` : "—"}</dd>
                  <dt>Livraison</dt><dd>{f.delivery === "yes" ? "Oui (tarif confirmé à la validation)" : "Retrait au studio"}</dd>
                </dl>
              </div>
            </fieldset>
            <fieldset>
              <legend>Consentements</legend>
              <label className="check">
                <input type="checkbox" checked={f.consent_accuracy} onChange={set("consent_accuracy")} />
                <span>Je confirme l'exactitude des informations saisies. *</span>
              </label>
              {errors.consent_accuracy && <p className="fld-error" role="alert">{errors.consent_accuracy}</p>}
              <label className="check">
                <input type="checkbox" checked={f.consent_privacy} onChange={set("consent_privacy")} />
                <span>J'accepte la <Link to="/confidentialite">politique de confidentialité</Link>. *</span>
              </label>
              {errors.consent_privacy && <p className="fld-error" role="alert">{errors.consent_privacy}</p>}
              <label className="check">
                <input type="checkbox" checked={f.consent_marketing} onChange={set("consent_marketing")} />
                <span>J'accepte de recevoir occasionnellement des offres de Franck G Photographie (facultatif).</span>
              </label>
            </fieldset>
          </>
        )}

        {serverError && <p className="notice error" role="alert">{serverError}</p>}

        <p style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {step > 0 && <button type="button" className="btn btn-ghost" onClick={back}>← Retour</button>}
          {step < STEPS.length - 1 && <button type="button" className="btn btn-primary" onClick={next}>Continuer →</button>}
          {step === STEPS.length - 1 && (
            <button type="button" className="btn btn-primary" onClick={submit} disabled={sending}>
              {sending ? <><span className="loading" aria-hidden="true" /> Envoi…</> : "Envoyer ma demande"}
            </button>
          )}
        </p>
      </form>
    </div>
  );
}
