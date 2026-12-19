import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { LockKeyhole } from "lucide-react";
import { useSession } from "./auth/SessionContext";
import { WorkspaceLayout } from "./components/layout/WorkspaceLayout";
import { ToastViewport } from "./components/ui/ToastProvider";
import { UnsavedGuardProvider } from "./components/ui/UnsavedGuardContext";
import { SignInPage } from "./features/auth/SignInPage";
import { ClientDetailPage } from "./features/clients/ClientDetailPage";
import { ClientsPage } from "./features/clients/ClientsPage";
import { OrderCreatePage } from "./features/orders/OrderCreatePage";
import { OrderDetailPage } from "./features/orders/OrderDetailPage";
import { OrdersPage } from "./features/orders/OrdersPage";
import { DesignQueuePage } from "./features/design/DesignQueuePage";
import { BillingPage } from "./features/billing/BillingPage";
import { AuditLogPage } from "./features/audit/AuditLogPage";
import { ReportsPage } from "./features/reports/ReportsPage";
import { UserManagementPage } from "./features/users/UserManagementPage";
import { AlertsPage } from "./features/notifications/AlertsPage";
import { ProfilePage } from "./features/profile/ProfilePage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { FloorInventoryPageRoute, InventoryManagementPage } from "./features/inventory/InventoryPages";
import {
  FloorTicketsPage,
  OutputLoggerPage,
} from "./features/production/ProductionPages";
import {
  DashboardPage,
  NotFoundPage,
  UnavailableModulePage,
} from "./features/pages/WorkspacePages";
import { canUserAccessRoute, workspaceRoutes, type WorkspaceRoute } from "./lib/routes";
import { translate, type Language } from "./lib/translations";
import {
  applyDisplayPreferences,
  loadStoredDisplayPreferences,
} from "./lib/displayPreferences";

function SessionLoading({ language }: { language: Language }) {
  return (
    <main className="session-loading" role="status">
      <span className="loading-mark" />
      <p>{translate(language, "loadingSession")}</p>
    </main>
  );
}

function LoginRoute({
  language,
  onChangeLanguage,
}: {
  language: Language;
  onChangeLanguage: (language: Language) => void;
}) {
  const { user, isRestoring } = useSession();
  if (isRestoring) return <SessionLoading language={language} />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <SignInPage language={language} onChangeLanguage={onChangeLanguage} />;
}

function AuthenticatedWorkspace({ language }: { language: Language }) {
  const { user, isRestoring } = useSession();
  const location = useLocation();

  if (isRestoring) return <SessionLoading language={language} />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

function PermissionRoute({
  route,
  language,
  children,
}: {
  route: WorkspaceRoute;
  language: Language;
  children: ReactNode;
}) {
  const { user } = useSession();
  if (!canUserAccessRoute(user, route)) {
    return (
      <div className="access-denied">
        <div className="access-icon"><LockKeyhole size={21} /></div>
        <p className="overline">{translate(language, route.titleKey)}</p>
        <h2>{translate(language, "accessDenied")}</h2>
        <Link className="secondary-button" to="/dashboard">{translate(language, "goDashboard")}</Link>
      </div>
    );
  }
  return children;
}

function getRoutePage(
  route: WorkspaceRoute,
  language: Language,
  onChangeLanguage: (language: Language) => void,
) {
  switch (route.path) {
    case "/dashboard":
      return <DashboardPage language={language} />;
    case "/orders":
      return <OrdersPage language={language} />;
    case "/orders/new":
      return <OrderCreatePage language={language} />;
    case "/orders/:id":
      return <OrderDetailPage language={language} />;
    case "/design-queue":
      return <DesignQueuePage language={language} />;
    case "/floor-tickets":
      return <FloorTicketsPage language={language} section="queue" />;
    case "/floor-tickets/:ticketId":
      return <FloorTicketsPage language={language} section="queue" />;
    case "/floor-in-production":
      return <FloorTicketsPage language={language} section="in-production" />;
    case "/floor-completed":
      return <FloorTicketsPage language={language} section="completed" />;
    case "/output-logger":
      return <OutputLoggerPage language={language} />;
    case "/inventory":
      return <InventoryManagementPage language={language} />;
    case "/floor-inventory":
      return <FloorInventoryPageRoute language={language} />;
    case "/billing":
      return <BillingPage language={language} />;
    case "/audit-log":
      return <AuditLogPage language={language} />;
    case "/reports":
      return <ReportsPage language={language} />;
    case "/users":
      return <UserManagementPage language={language} />;
    case "/alerts":
      return <AlertsPage language={language} />;
    case "/profile":
      return <ProfilePage language={language} />;
    case "/settings":
      return <SettingsPage language={language} onChangeLanguage={onChangeLanguage} />;
    case "/clients":
      return <ClientsPage language={language} />;
    case "/clients/:id":
      return <ClientDetailPage language={language} />;
    default:
      return <UnavailableModulePage language={language} route={route} />;
  }
}

export default function App() {
  const [language, setLanguage] = useState<Language>("en");
  const { user } = useSession();

  useEffect(() => {
    applyDisplayPreferences(loadStoredDisplayPreferences(), false);
  }, []);

  useEffect(() => {
    if (user?.preferences?.language) {
      setLanguage(user.preferences.language === "AM" ? "am" : "en");
    }
    if (user?.preferences) {
      applyDisplayPreferences(user.preferences, true);
    }
  }, [
    user?.preferences,
    user?.preferences?.language,
    user?.preferences?.fontSize,
    user?.preferences?.fontFamily,
    user?.preferences?.theme,
  ]);

  return (
    <UnsavedGuardProvider language={language}>
      <div lang={language} className={language === "am" ? "app app-am" : "app"}>
      <Routes>
        <Route path="/login" element={<LoginRoute language={language} onChangeLanguage={setLanguage} />} />
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route element={<AuthenticatedWorkspace language={language} />}>
          <Route element={<WorkspaceLayout language={language} onChangeLanguage={setLanguage} />}>
            {workspaceRoutes.map((route) => (
              <Route
                key={route.path}
                path={route.path.slice(1)}
                element={
                  <PermissionRoute route={route} language={language}>
                    {getRoutePage(route, language, setLanguage)}
                  </PermissionRoute>
                }
              />
            ))}
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage language={language} />} />
      </Routes>
      <ToastViewport language={language} />
      </div>
    </UnsavedGuardProvider>
  );
}
