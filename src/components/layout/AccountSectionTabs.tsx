import { NavLink } from "react-router-dom";
import { Bell, FileClock, Settings, UserRound } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { translate, type Language } from "../../lib/translations";
import { useUnsavedGuard } from "../ui/UnsavedGuardContext";

/** Keeps personal settings, profile, notifications, and audit navigation together. */
export function AccountSectionTabs({ language }: { language: Language }) {
  const { user } = useSession();
  const { guardedNavigate } = useUnsavedGuard();
  const tabs = [
    { path: "/settings", permission: "settings:read", key: "settings" as const, Icon: Settings },
    { path: "/profile", permission: "profile:read", key: "myProfile" as const, Icon: UserRound },
    { path: "/alerts", permission: "notifications:read", key: "notifications" as const, Icon: Bell },
    { path: "/audit-log", permission: "audit:read", key: "auditLog" as const, Icon: FileClock },
  ];
  return (
    <nav className="account-section-tabs" aria-label={translate(language, "accountNavigation")}>
      {tabs.filter((tab) => user?.permissions.includes(tab.permission)).map(({ path, key, Icon }) => (
        <NavLink
          key={path}
          to={path}
          className={({ isActive }) => `account-section-tab${isActive ? " active" : ""}`}
          onClick={(event) => {
            event.preventDefault();
            guardedNavigate(path);
          }}
        >
          <Icon size={16} aria-hidden="true" /><span>{translate(language, key)}</span>
        </NavLink>
      ))}
    </nav>
  );
}
