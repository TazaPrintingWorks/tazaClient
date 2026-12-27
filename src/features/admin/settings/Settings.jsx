import { NavLink, Outlet } from "react-router-dom";
import {
  IconUserCircle,
  IconBell,
  IconShield,
  IconHistory,
  IconDatabaseExport,
} from "@tabler/icons-react";
import useAuth from "../../../hooks/useAuth";
import useTranslation from "../../../hooks/useTranslation";
import "./Settings.css";
import PageHeader from "@/component/pageHeader/PageHeader";

const ALL_ROLES = [
  "admin",
  "assistant",
  "store_keeper",
  "finance",
  "first_manager",
  "second_manager",
  "designer",
  "operator",
  "print_operator",
  "garment_operator",
];

const TABS = [
  {
    key: "profile",
    label: "Profile",
    path: "profile",
    icon: IconUserCircle,
    roles: ALL_ROLES,
  },
  {
    key: "notifications",
    label: "Notification (Alert)",
    path: "notifications",
    icon: IconBell,
    roles: ALL_ROLES,
  },
  {
    key: "permissions",
    label: "Permissions",
    path: "permissions",
    icon: IconShield,
    roles: ["admin"],
  },
  {
    key: "auditLogs",
    label: "Audit Logs",
    path: "audit-logs",
    icon: IconHistory,
    roles: ["admin"],
  },
  {
    key: "backup",
    label: "Backup & Restore",
    path: "backup",
    icon: IconDatabaseExport,
    roles: ["admin"],
  },
];

export default function Settings() {
  const { role } = useAuth();
  const { t } = useTranslation();
  const visibleTabs = TABS.filter((tab) => tab.roles.includes(role));

  return (
    <main className="settings-uniform-page">
      <div className="settings-uniform-head">
        <PageHeader
          title="Settings"
          subtitle="Manage your profile, notifications, and access controls."
          breadcrumbs={[{ label: "Home", href: "/dashboard" }, "Settings"]}
        />
      </div>

      <nav className="settings-tabs">
        {visibleTabs.map(({ key, label, path, icon: Icon }) => (
          <NavLink
            key={key}
            to={path}
            className={({ isActive }) =>
              `settings-tab${isActive ? " settings-tab--active" : ""}`
            }
          >
            <Icon size={18} />
            {t(label)}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </main>
  );
}
