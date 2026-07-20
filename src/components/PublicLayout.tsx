import { Link, NavLink, Outlet } from "react-router-dom";
import { COMPANY } from "../lib/constants";

export default function PublicLayout() {
  return (
    <>
      <header className="site-header">
        <div className="container">
          <Link to="/" className="brand" aria-label="Accueil — Franck G Photographie">
            <img className="logo-mark" src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
            <span>
              <strong>La Borne à Selfie</strong>
              <small>Franck G Photographie · Tarn</small>
            </span>
          </Link>
          <nav className="site-nav" aria-label="Navigation principale">
            <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
              Accueil
            </NavLink>
            <NavLink to="/reserver" className={({ isActive }) => (isActive ? "active" : "")}>
              Demander une réservation
            </NavLink>
          </nav>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container">
          <strong>{COMPANY.name}</strong>
          <span>{COMPANY.address}</span>
          <span>
            {COMPANY.phone} · <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
          </span>
          <span>
            <a href="https://www.franckgphotographie.fr/location-photobooth-tarn">Site principal</a>
            {" · "}
            <Link to="/confidentialite">Politique de confidentialité</Link>
            {" · "}
            <Link to="/admin">Espace administrateur</Link>
          </span>
          <span className="fine">
            Une demande envoyée sur ce site ne vaut pas confirmation : la réservation devient
            définitive uniquement après validation par {COMPANY.name}.
          </span>
        </div>
      </footer>
    </>
  );
}
