import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PublicAvailabilityCalendar from "../../components/PublicAvailabilityCalendar";
import { formatEuros } from "../../lib/format";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";
import type { Package } from "../../lib/types";

export default function HomePage() {
  const [packages, setPackages] = useState<Package[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from("packages")
      .select("*")
      .eq("active", true)
      .order("price_cents")
      .then(({ data }) => setPackages((data as Package[]) ?? []));
  }, []);

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow">Location de photobooth · Albi &amp; Tarn</p>
            <h1>
              La Spherik, l'animation photo
              <br />
              qui rassemble vos invités.
            </h1>
            <p className="lede">
              Trois bornes à selfies Spherik, prêtes pour vos mariages, anniversaires, soirées
              d'entreprise et salons. Tirages 10&nbsp;×&nbsp;15&nbsp;cm, GIF, boomerang, vidéo et
              galerie privée en ligne.
            </p>
            <p style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link className="btn btn-primary" to="/reserver">
                Demander la réservation d'une borne
              </Link>
              <a className="btn btn-ghost" href="#disponibilites">
                Voir les disponibilités
              </a>
            </p>
          </div>
          <div className="ring-hero" aria-hidden="true">
            <div className="caption">
              <strong>Spherik</strong>
              <span className="muted">3 bornes · prises de vue illimitées</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="formules">
        <div className="container">
          <p className="eyebrow">Formules</p>
          <h2>Choisissez votre formule, je m'occupe du reste</h2>
          {!isSupabaseConfigured && (
            <p className="notice warn">
              La plateforme n'est pas encore reliée à la base de données (voir le guide
              d'installation). Les formules s'afficheront ici automatiquement.
            </p>
          )}
          <div className="grid-2">
            {packages.map((p) => (
              <article className="card" key={p.id}>
                <h3>{p.name}</h3>
                <p className="muted">{p.description}</p>
                <p>
                  <strong style={{ fontSize: "1.4rem" }}>{formatEuros(p.price_cents)}</strong>{" "}
                  <span className="muted">TTC · {p.print_count} tirages inclus</span>
                </p>
                <p className="muted" style={{ fontSize: "0.9rem" }}>
                  {p.unlimited_photos ? "Prises de vue illimitées · " : ""}
                  {[
                    p.gif_enabled ? "GIF" : "",
                    p.boomerang_enabled ? "Boomerang" : "",
                    p.video_enabled ? "Vidéo" : "",
                  ]
                    .filter(Boolean)
                    .join(" / ")}
                  {p.custom_template_enabled ? " · maquette personnalisée" : ""}
                  {p.private_gallery_enabled ? " · galerie privée" : ""}
                  {p.weekday_only ? " · en semaine uniquement" : ""}
                </p>
                <Link className="btn btn-ink btn-sm" to="/reserver">
                  Demander cette formule
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="disponibilites">
        <div className="container">
          <p className="eyebrow">Disponibilités</p>
          <h2>Calendrier des bornes</h2>
          <p className="muted">
            Une date n'apparaît « Complet » que lorsque les trois bornes Spherik sont déjà
            réservées. Dans tous les cas, la réservation devient définitive uniquement après ma
            validation.
          </p>
          <PublicAvailabilityCalendar />
        </div>
      </section>

      <section className="section">
        <div className="container grid-3">
          <div className="card">
            <h3>Installation en 5 minutes</h3>
            <p className="muted">
              La Spherik est compacte et se monte très simplement. Retrait au studio de Saint-Juéry
              ou livraison, installation et reprise sur votre lieu de réception.
            </p>
          </div>
          <div className="card">
            <h3>Vos photos, tout de suite</h3>
            <p className="muted">
              Tirages instantanés 10 × 15 cm, envoi par e-mail, puis galerie privée en ligne sous 7
              jours ouvrés pour retrouver toutes les photos de la soirée.
            </p>
          </div>
          <div className="card">
            <h3>Un contrat clair</h3>
            <p className="muted">
              Après validation, vous recevez votre contrat personnalisé par e-mail : dates, formule,
              tarif, acompte et solde — sans surprise.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
