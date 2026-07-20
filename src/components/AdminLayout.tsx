import { useEffect, useState } from "react";
import { Navigate, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useIdleLogout } from "../hooks/useIdleLogout";
import { useSession } from "../hooks/useSession";
import { supabase } from "../lib/supabase";

export default function AdminLayout() {
  const { session, loading } = useSession();
  const [adminOk, setAdminOk] = useState<boolean | null>(null);
  const navigate = useNavigate();
  useIdleLogout(30);

  useEffect(() => {
    if (!session) {
      setAdminOk(null);
      return;
    }
    supabase
      .from("admin_profiles")
      .select("user_id, active")
      .eq("user_id", session.user.id)
      .maybeSingle()
      .then(({ data }) => setAdminOk(Boolean(data?.active)));
  }, [session]);

  if (loading) return <div className="container section"><span className="loading" /> Chargement…</div>;
  if (!session) return <Navigate to="/admin/login" replace />;

  if (adminOk === false) {
    return (
      <div className="container narrow section">
        <div className="notice error">
          Ce compte n'est pas autorisé à accéder à l'administration. Ajoutez-le dans la table{" "}
          <code>admin_profiles</code> (voir docs/02-premier-admin.md).
        </div>
        <button className="btn btn-ghost" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </div>
    );
  }

  const links = [
    { to: "/admin", label: "Tableau de bord", end: true },
    { to: "/admin/reservations", label: "Réservations" },
    { to: "/admin/calendrier", label: "Calendrier" },
    { to: "/admin/reglages", label: "Réglages" },
  ];

  return (
    <>
      <div className="admin-bar">
        <div className="container">
          <img className="logo-mark" style={{ width: 26, height: 26 }} src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
          <strong>Administration</strong>
          <nav aria-label="Navigation administration">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? "active" : "")}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <span className="spacer" />
          <span style={{ fontSize: "0.85rem", color: "#aab4c4" }}>{session.user.email}</span>
          <button
            className="btn btn-ghost btn-sm"
            style={{ borderColor: "rgba(255,255,255,0.3)", color: "#fff" }}
            onClick={async () => {
              await supabase.auth.signOut();
              navigate("/admin/login");
            }}
          >
            Déconnexion
          </button>
        </div>
      </div>
      <main className="container" style={{ paddingTop: 26, paddingBottom: 60 }}>
        {adminOk === null ? <p><span className="loading" /> Vérification du compte…</p> : <Outlet />}
      </main>
    </>
  );
}
