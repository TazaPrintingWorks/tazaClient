import {
  Archive,
  Bell,
  Boxes,
  ChartNoAxesCombined,
  ClipboardList,
  ClipboardPenLine,
  FileClock,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageOpen,
  Palette,
  Printer,
  Settings,
  UserCog,
  UserRound,
  UsersRound,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../auth/SessionContext";
import { LanguageSwitch } from "../LanguageSwitch";
import { workspaceRoutes } from "../../lib/routes";
import { translate, type Language, type TranslationKey } from "../../lib/translations";
import { apiClient, type NotificationListResponse, type UserNotification } from "../../lib/api";
import { formatDateForUser } from "../../lib/dateFormat";

type IconType = typeof LayoutDashboard;

const iconByPath: Record<string, IconType> = {
  "/dashboard": LayoutDashboard,
  "/orders": ClipboardList,
  "/clients": UsersRound,
  "/design-queue": Palette,
  "/floor-tickets": Printer,
  "/inventory": Boxes,
  "/floor-inventory": PackageOpen,
  "/billing": Archive,
  "/reports": ChartNoAxesCombined,
  "/audit-log": FileClock,
  "/settings": Settings,
  "/profile": UserRound,
  "/users": UserCog,
  "/output-logger": ClipboardPenLine,
  "/alerts": Bell,
};

const desktopGroups: Array<{
  label: TranslationKey;
  routes: string[];
}> = [
  { label: "workspaceGroup", routes: ["/dashboard", "/alerts"] },
  { label: "ordersGroup", routes: ["/orders", "/clients"] },
  { label: "productionGroup", routes: ["/design-queue", "/floor-tickets", "/output-logger"] },
  {
    label: "managementGroup",
    routes: ["/users", "/inventory", "/billing", "/reports", "/audit-log", "/profile", "/settings"],
  },
];

const floorNavigation = [
  { path: "/floor-tickets", title: "floorTickets" as const },
  { path: "/floor-inventory", title: "floorInventory" as const },
  { path: "/output-logger", title: "outputLogger" as const },
  { path: "/alerts", title: "alerts" as const },
];

function isActivePath(pathname: string, routePath: string) {
  if (routePath === "/orders") return pathname === "/orders" || /^\/orders\/[^/]+$/.test(pathname);
  if (routePath === "/clients") return pathname === "/clients" || /^\/clients\/[^/]+$/.test(pathname);
  if (routePath === "/floor-tickets") return pathname === routePath || /^\/floor-tickets\/[^/]+$/.test(pathname);
  return pathname === routePath;
}

export function WorkspaceLayout({
  language,
  onChangeLanguage,
}: {
  language: Language;
  onChangeLanguage: (language: Language) => void;
}) {
  const { user, signOut } = useSession();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => window.localStorage.getItem("taza-sidebar-collapsed") === "true",
  );
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia("(max-width: 700px)").matches,
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const text = (key: TranslationKey) => translate(language, key);
  const route = workspaceRoutes.find((item) => {
    const pattern = new RegExp(`^${item.path.replace(/:[^/]+/g, "[^/]+")}/?$`);
    return pattern.test(location.pathname);
  });
  const isFloorUser = user?.floorScope !== "OFFICE";
  const [streamStatus, setStreamStatus] = useState<"connecting" | "connected" | "offline">("connecting");
  const notificationsEnabled = Boolean(
    user?.id && user.permissions.includes("notifications:read"),
  );
  const notificationsQuery = useQuery({
    queryKey: ["notifications", user?.id, "list"],
    queryFn: () => apiClient.request<NotificationListResponse>("/notifications?limit=20"),
    enabled: notificationsEnabled,
    staleTime: 15_000,
    refetchInterval: streamStatus === "connected" ? false : 30_000,
  });
  const notificationCountQuery = useQuery({
    queryKey: ["notifications", user?.id, "unread-count"],
    queryFn: () => apiClient.request<{ data: { unreadCount: number } }>("/notifications/unread-count"),
    enabled: notificationsEnabled,
    staleTime: 15_000,
    refetchInterval: streamStatus === "connected" ? false : 30_000,
  });
  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationCountQuery.data?.data.unreadCount
    ?? notificationsQuery.data?.unreadCount
    ?? 0;

  // The fetch-based stream carries the in-memory access token in its Authorization header.
  useEffect(() => {
    if (!notificationsEnabled || !user?.id) return;
    let isMounted = true;
    let retryDelay = 1_000;
    let retryTimer: number | undefined;
    let activeController: AbortController | null = null;

    const connect = async () => {
      activeController = new AbortController();
      try {
        await apiClient.streamEvents("/notifications/stream", (eventName, payload) => {
          if (!isMounted) return;
          if (eventName === "stream.ready") {
            setStreamStatus("connected");
            retryDelay = 1_000;
          }
          if (eventName === "notification.count") {
            const eventData = payload as { unreadCount?: number };
            queryClient.setQueryData(
              ["notifications", user.id, "unread-count"],
              { data: { unreadCount: Math.max(0, Number(eventData.unreadCount ?? 0)) } },
            );
          }
          if (eventName === "notification.created" || eventName === "notification.read") {
            void queryClient.invalidateQueries({ queryKey: ["notifications", user.id, "list"] });
            void queryClient.invalidateQueries({ queryKey: ["notifications", user.id, "alerts"] });
            void queryClient.invalidateQueries({ queryKey: ["dashboard", user.id] });
          }
        }, activeController.signal);
      } catch (error) {
        if (!isMounted || (error instanceof DOMException && error.name === "AbortError")) return;
        setStreamStatus("offline");
      } finally {
        if (isMounted) {
          setStreamStatus("offline");
          retryTimer = window.setTimeout(() => void connect(), retryDelay);
          retryDelay = Math.min(retryDelay * 2, 30_000);
        }
      }
    };

    void connect();
    return () => {
      isMounted = false;
      activeController?.abort();
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [notificationsEnabled, queryClient, user?.id]);

  useEffect(() => {
    window.localStorage.setItem("taza-sidebar-collapsed", String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 700px)");
    const updateViewport = () => setIsMobile(mediaQuery.matches);
    mediaQuery.addEventListener("change", updateViewport);
    return () => mediaQuery.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    setMobileNavOpen(false);
    setNotificationsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!notificationsOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !notificationsRef.current?.contains(event.target)) {
        setNotificationsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNotificationsOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [notificationsOpen]);

  async function handleSignOut() {
    try {
      await signOut();
    } catch {
      return;
    }
  }

  async function markNotificationRead(notification: UserNotification) {
    if (notification.readAt) return;
    try {
      await apiClient.request(`/notifications/${notification.id}/read`, { method: "PATCH" });
      await queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    } catch {
      await notificationsQuery.refetch();
      await notificationCountQuery.refetch();
    }
  }

  async function markAllNotificationsRead() {
    try {
      await apiClient.request("/notifications/read-all", { method: "PATCH" });
      await queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
    } catch {
      await notificationsQuery.refetch();
      await notificationCountQuery.refetch();
    }
  }

  function notificationLink(notification: UserNotification): string {
    const link = notification.link ?? "/alerts";
    return link.startsWith("/") && !link.startsWith("//") ? link : "/alerts";
  }

  function navLink(path: string, title: TranslationKey) {
    const routeMetadata = workspaceRoutes.find((item) => item.path === path);
    if (!routeMetadata || !user?.permissions.includes(routeMetadata.permission)) return null;
    const Icon = iconByPath[path] ?? UserRound;
    return (
      <NavLink
        key={path}
        to={path}
        className={({ isActive }) =>
          `nav-link${isActive || isActivePath(location.pathname, path) ? " active" : ""}`
        }
        aria-current={isActivePath(location.pathname, path) ? "page" : undefined}
        title={text(title)}
        end={path === "/dashboard" || path === "/orders" || path === "/clients"}
        onClick={() => {
          if (isMobile) setMobileNavOpen(false);
        }}
      >
        <Icon size={18} aria-hidden="true" />
        <span>{text(title)}</span>
      </NavLink>
    );
  }

  return (
    <div className={`workspace-shell${isFloorUser ? " floor-workspace" : ""}${sidebarCollapsed ? " sidebar-collapsed" : ""}${mobileNavOpen ? " mobile-nav-open" : ""}`}>
      <aside className="workspace-sidebar">
        <div className="sidebar-header">
          <Link className="shell-brand" to="/dashboard" aria-label="Taza Operations home">
            <span className="shell-brand-mark">
              <img src="/taza-mark.png" alt="" />
            </span>
            <span className="shell-brand-copy"><strong>TAZA</strong><small>OPERATIONS</small></span>
          </Link>
        </div>
        <nav id="workspace-navigation" className="sidebar-navigation" aria-label={text("openNavigation")}>
          {desktopGroups.map((group) => {
            const links = group.routes.map((path) => {
              const metadata = workspaceRoutes.find((item) => item.path === path);
              return metadata ? navLink(path, metadata.titleKey) : null;
            }).filter(Boolean);
            return links.length > 0 ? (
              <section className="nav-group" key={group.label}>
                <h2>{text(group.label)}</h2>
                {links}
              </section>
            ) : null;
          })}
        </nav>
        <div className="sidebar-footer">
          <button
            type="button"
            className="signout-button"
            aria-label={text("logout")}
            title={text("logout")}
            onClick={handleSignOut}
          >
            <LogOut size={17} aria-hidden="true" />
            <span className="signout-label">{text("logout")}</span>
          </button>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="topbar-title-group">
            <button
              type="button"
              className="sidebar-toggle topbar-sidebar-toggle"
              aria-label={text(
                isMobile
                  ? mobileNavOpen ? "closeNavigation" : "openNavigation"
                  : sidebarCollapsed ? "expandSidebar" : "collapseSidebar",
              )}
              aria-expanded={isMobile ? mobileNavOpen : !sidebarCollapsed}
              aria-controls="workspace-navigation"
              title={text(
                isMobile
                  ? mobileNavOpen ? "closeNavigation" : "openNavigation"
                  : sidebarCollapsed ? "expandSidebar" : "collapseSidebar",
              )}
              onClick={() => {
                if (isMobile) {
                  setMobileNavOpen((current) => !current);
                } else {
                  setSidebarCollapsed((current) => !current);
                }
              }}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <div className="page-context">
              <span className="context-floor">
                <span className="context-dot" />
                {user?.floorScope === "PRINTING"
                  ? text("largeFormat")
                  : user?.floorScope === "GARMENT"
                    ? text("garment")
                    : text("office")}
              </span>
              <h1>{route ? text(route.titleKey) : text("dashboard")}</h1>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="topbar-notifications" ref={notificationsRef}>
              <button
                className="notification-button"
                type="button"
                aria-label={`${text("notifications")} (${unreadCount})`}
                aria-expanded={notificationsOpen}
                aria-controls="notification-panel"
                title={text("notifications")}
                onClick={() => setNotificationsOpen((current) => !current)}
              >
                <Bell size={18} aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="notification-count" aria-hidden="true">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
              {notificationsOpen && (
                <section
                  id="notification-panel"
                  className="notification-panel"
                  aria-label={text("notifications")}
                >
                  <div className="notification-panel-heading">
                    <strong>{text("notifications")}</strong>
                    <span className={`notification-stream-status ${streamStatus}`} title={text(
                      streamStatus === "connected" ? "liveUpdatesOn" : "liveUpdatesReconnecting",
                    )} />
                    <strong>{unreadCount.toLocaleString(language === "am" ? "am-ET" : "en-ET")}</strong>
                  </div>
                  <h2>{text("recentNotifications")}</h2>
                  {unreadCount > 0 && (
                    <button
                      className="notification-mark-read"
                      type="button"
                      onClick={() => void markAllNotificationsRead()}
                    >
                      {text("markAllRead")}
                    </button>
                  )}
                  {notificationsQuery.isPending ? (
                    <p className="notification-state" role="status">{text("loading")}</p>
                  ) : notificationsQuery.error ? (
                    <div className="notification-state" role="alert">
                      <p>{text("loadFailed")}</p>
                      <button
                        type="button"
                        onClick={() => void notificationsQuery.refetch()}
                      >
                        {text("retry")}
                      </button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <p className="notification-state">{text("noNotifications")}</p>
                  ) : (
                    <div className="notification-list">
                      {notifications.map((item) => (
                        <Link
                          className={`notification-item${item.readAt ? " read" : " unread"}`}
                          to={notificationLink(item)}
                          key={item.id}
                          onClick={() => {
                            void markNotificationRead(item);
                            setNotificationsOpen(false);
                          }}
                        >
                          <span className="notification-item-marker" />
                          <span>
                            <strong>{language === "am" ? item.titleAm : item.titleEn}</strong>
                            <small>{language === "am" ? item.messageAm : item.messageEn}</small>
                            <small>{formatDateForUser(item.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</small>
                          </span>
                        </Link>
                      ))}
                      <Link className="notification-view-all" to="/alerts" onClick={() => setNotificationsOpen(false)}>
                        {text("viewAllNotifications")}
                      </Link>
                    </div>
                  )}
                </section>
              )}
            </div>
            <LanguageSwitch language={language} onChange={onChangeLanguage} />
            <Link className="topbar-profile" to="/profile" title={text("myProfile")} aria-label={text("myProfile")}>
              <span className="avatar avatar-small">{user?.fullName.charAt(0).toUpperCase()}</span>
              <span className="topbar-profile-name">{user?.fullName}</span>
            </Link>
          </div>
        </header>
        <main className="workspace-content">
          <Outlet />
        </main>
      </div>

      {isMobile && mobileNavOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label={text("closeNavigation")}
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {isFloorUser && (
        <nav className="floor-bottom-nav" aria-label={text("openNavigation")}>
          {floorNavigation.map((item) => {
            if (!user?.permissions.includes(
              workspaceRoutes.find((routeItem) => routeItem.path === item.path)?.permission ?? "",
            )) return null;
            const Icon = iconByPath[item.path];
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `floor-nav-link${isActive || isActivePath(location.pathname, item.path) ? " active" : ""}`
                }
              >
                {Icon && <Icon size={19} aria-hidden="true" />}
                <span>{text(item.title)}</span>
              </NavLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}
