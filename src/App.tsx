import { HashRouter, Route, Routes } from "react-router-dom";
import PublicLayout from "./components/PublicLayout";
import AdminLayout from "./components/AdminLayout";
import HomePage from "./pages/public/HomePage";
import RequestPage from "./pages/public/RequestPage";
import PrivacyPage from "./pages/public/PrivacyPage";
import LoginPage from "./pages/admin/LoginPage";
import DashboardPage from "./pages/admin/DashboardPage";
import ReservationsListPage from "./pages/admin/ReservationsListPage";
import ReservationDetailPage from "./pages/admin/ReservationDetailPage";
import CalendarAdminPage from "./pages/admin/CalendarAdminPage";
import SettingsPage from "./pages/admin/SettingsPage";

/**
 * HashRouter : sur GitHub Pages, un rechargement de /reserver renverrait une 404.
 * Avec le hash (…/borneaselfie/#/reserver), toutes les routes restent servies par index.html.
 */
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/reserver" element={<RequestPage />} />
          <Route path="/confidentialite" element={<PrivacyPage />} />
        </Route>
        <Route path="/admin/login" element={<LoginPage />} />
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<DashboardPage />} />
          <Route path="/admin/reservations" element={<ReservationsListPage />} />
          <Route path="/admin/reservations/:id" element={<ReservationDetailPage />} />
          <Route path="/admin/calendrier" element={<CalendarAdminPage />} />
          <Route path="/admin/reglages" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<PublicLayout />} />
      </Routes>
    </HashRouter>
  );
}
