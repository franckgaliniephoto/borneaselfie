import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSession } from "../../hooks/useSession";
import { isSupabaseConfigured, supabase } from "../../lib/supabase";

export default function LoginPage() {
  const navigate = useNavigate();
  const { session } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMsg({ kind: "error", text: "Identifiants incorrects, ou compte inexistant." });
    else navigate("/admin");
  }

  async function forgot() {
    if (!email) {
      setMsg({ kind: "info", text: "Saisissez d'abord votre adresse e-mail, puis cliquez à nouveau." });
      return;
    }
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}#/admin/login`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    setMsg(
      error
        ? { kind: "error", text: "Envoi impossible. Réessayez dans quelques minutes." }
        : { kind: "ok", text: "E-mail envoyé : ouvrez le lien reçu, puis définissez un nouveau mot de passe ci-dessous." },
    );
  }

  async function updatePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      setMsg({ kind: "error", text: "Le nouveau mot de passe doit contenir au moins 8 caractères." });
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setMsg(
      error
        ? { kind: "error", text: "Changement impossible : " + error.message }
        : { kind: "ok", text: "Mot de passe mis à jour. Vous pouvez accéder à l'administration." },
    );
  }

  return (
    <div className="container section" style={{ maxWidth: 460 }}>
      <p className="eyebrow">Espace privé</p>
      <h1 style={{ fontSize: "1.9rem" }}>Administration</h1>
      {!isSupabaseConfigured && (
        <p className="notice warn">Supabase n'est pas configuré (variables VITE_ manquantes) : la connexion est impossible.</p>
      )}
      {msg && <p className={`notice ${msg.kind === "ok" ? "ok" : msg.kind === "error" ? "error" : "info"}`}>{msg.text}</p>}

      <form className="card" onSubmit={signIn}>
        <label className="fld">
          <span>Adresse e-mail</span>
          <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="fld">
          <span>Mot de passe</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <p style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn btn-primary" disabled={busy} type="submit">
            {busy ? "Connexion…" : "Se connecter"}
          </button>
          <button className="btn btn-ghost" type="button" onClick={forgot}>Mot de passe oublié</button>
        </p>
      </form>

      {session && (
        <form className="card" onSubmit={updatePassword} style={{ marginTop: 16 }}>
          <h3>Définir un nouveau mot de passe</h3>
          <p className="muted" style={{ fontSize: "0.9rem" }}>
            Connecté en tant que {session.user.email}. Utilisez ce formulaire après un lien de réinitialisation.
          </p>
          <label className="fld">
            <span>Nouveau mot de passe</span>
            <input type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </label>
          <p style={{ display: "flex", gap: 10 }}>
            <button className="btn btn-ink" type="submit">Mettre à jour</button>
            <Link className="btn btn-ghost" to="/admin">Aller à l'administration</Link>
          </p>
        </form>
      )}
      <p><Link to="/">← Retour au site public</Link></p>
    </div>
  );
}
