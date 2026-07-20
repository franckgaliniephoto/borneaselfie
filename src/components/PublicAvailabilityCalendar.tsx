import { useEffect, useState } from "react";
import MonthCalendar from "./MonthCalendar";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

/**
 * Vue publique : n'affiche QUE les jours « Complet » (les 3 bornes réservées).
 * Aucune donnée personnelle ne transite ici — la fonction SQL ne renvoie que des dates.
 */
export default function PublicAvailabilityCalendar() {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [fullDays, setFullDays] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const from = `${ym.y}-${String(ym.m + 1).padStart(2, "0")}-01`;
    const to = new Date(ym.y, ym.m + 1, 0);
    const toIso = `${to.getFullYear()}-${String(to.getMonth() + 1).padStart(2, "0")}-${String(to.getDate()).padStart(2, "0")}`;
    supabase
      .rpc("get_full_days", { p_from: from, p_to: toIso })
      .then(({ data, error }) => {
        if (error) setError("Le calendrier est momentanément indisponible.");
        else setFullDays(new Set(((data as { day: string }[] | null) ?? []).map((r) => r.day)));
      });
  }, [ym]);

  return (
    <div>
      {error && <p className="notice warn">{error}</p>}
      <MonthCalendar
        year={ym.y}
        month={ym.m}
        onNavigate={(y, m) => setYm({ y, m })}
        renderDay={(iso, inMonth) =>
          inMonth && fullDays.has(iso) ? <span className="flag">Complet</span> : null
        }
        legend={
          <>
            <span>
              <span className="dotswatch" style={{ background: "var(--danger-bg)", border: "1px solid var(--danger)" }} />
              Complet — les 3 bornes sont réservées
            </span>
            <span>Les autres dates semblent disponibles ; la disponibilité définitive reste soumise à validation.</span>
          </>
        }
      />
    </div>
  );
}
