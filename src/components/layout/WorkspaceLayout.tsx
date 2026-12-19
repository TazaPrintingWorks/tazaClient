import {
  Archive,
  Bell,
  Boxes,
  Calendar,
  ChartNoAxesCombined,
  CheckCircle2,
  ClipboardList,
  ClipboardPenLine,
  Clock3,
  Cog,
  FileClock,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageOpen,
  Palette,
  Printer,
  Search,
  Settings,
  UserCog,
  UserRound,
  UsersRound,
  WifiOff,
} from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../auth/SessionContext";
import { LanguageSwitch } from "../LanguageSwitch";
import { ChevronDown } from "lucide-react";
import { canRoleAccessRoute, canUserAccessRoute, workspaceRoutes } from "../../lib/routes";
import { translate, type Language, type TranslationKey } from "../../lib/translations";
import { apiClient, type NotificationListResponse, type UserNotification } from "../../lib/api";
import { formatDateForUser } from "../../lib/dateFormat";
import { playActionAlertSound, speakActionAlert, stopActionAlertSpeech } from "../../lib/alertAudio";
import { ACTION_DRAFTS_EVENT, listActionDrafts, type ActionDraft } from "../../lib/actionDraftStore";
import { ActionAlertOverlay } from "../ui/ActionAlertOverlay";
import { CountdownAccountabilityWatcher } from "../ui/CountdownAccountabilityWatcher";
import { DeveloperFooter } from "../ui/DeveloperFooter";
import { useUnsavedGuard } from "../ui/UnsavedGuardContext";

type IconType = typeof LayoutDashboard;

const iconByPath: Record<string, IconType> = {
  "/dashboard": LayoutDashboard,
  "/orders": ClipboardList,
  "/clients": UsersRound,
  "/design-queue": Palette,
  "/floor-tickets": Printer,
  "/floor-in-production": Cog,
  "/floor-completed": CheckCircle2,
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
  { label: "workspaceGroup", routes: ["/dashboard"] },
  { label: "ordersGroup", routes: ["/orders", "/clients"] },
  {
    label: "productionGroup",
    routes: [
      "/design-queue",
      "/floor-tickets",
      "/floor-in-production",
      "/floor-completed",
      "/output-logger",
      "/floor-inventory",
    ],
  },
  {
    label: "managementGroup",
    routes: ["/users", "/inventory", "/billing", "/reports", "/audit-log"],
  },
];

const floorNavigation = [
  { path: "/floor-tickets", title: "floorTickets" as const },
  { path: "/floor-in-production", title: "inProductionNav" as const },
  { path: "/floor-completed", title: "completedNav" as const },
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
  const navigate = useNavigate();
  const { guardAction, guardedNavigate } = useUnsavedGuard();
  const queryClient = useQueryClient();
  const [quickSearch, setQuickSearch] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => window.localStorage.getItem("taza-sidebar-collapsed") === "true",
  );
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia("(max-width: 700px)").matches,
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [realtimeAlerts, setRealtimeAlerts] = useState<UserNotification[]>([]);
  const [pausedOnPath, setPausedOnPath] = useState<string | null>(null);
  const [markingAllModalRead, setMarkingAllModalRead] = useState(false);
  const [pendingDrafts, setPendingDrafts] = useState<ActionDraft[]>(() => listActionDrafts(user?.id));
  const alertRedirectedRef = useRef(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const text = (key: TranslationKey) => translate(language, key);
  const route = workspaceRoutes.find((item) => {
    const pattern = new RegExp(`^${item.path.replace(/:[^/]+/g, "[^/]+")}/?$`);
    return pattern.test(location.pathname);
  });
  const isFloorUser = user?.floorScope !== "OFFICE";
  const [isOffline, setIsOffline] = useState(() => typeof navigator !== "undefined" ? !navigator.onLine : false);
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

  const dashboardBadgeQuery = useQuery({
    queryKey: ["dashboard", user?.id],
    queryFn: () => apiClient.request<{ data: import("../../lib/api").DashboardSummary }>("/dashboard/summary"),
    enabled: Boolean(user?.id),
    staleTime: 25_000,
  });

  const canReadProductionSidebar = Boolean(
    user?.id
    && user.permissions.includes("production:read")
    && (
      canRoleAccessRoute(user.role, "/floor-tickets")
      || canRoleAccessRoute(user.role, "/floor-in-production")
      || canRoleAccessRoute(user.role, "/floor-completed")
      || canRoleAccessRoute(user.role, "/output-logger")
    ),
  );

  const productionBadgeQuery = useQuery({
    queryKey: ["production-tickets", user?.id],
    queryFn: () =>
      apiClient.request<{
        data: Array<{
          status: string;
          outputs?: Array<{ goodQuantity: string; scrapQuantity: string }>;
        }>;
      }>("/production/tickets"),
    enabled: canReadProductionSidebar,
    staleTime: 20_000,
  });

  const canReadDesignSidebar = Boolean(
    user?.id && user.permissions.includes("design:read") && canRoleAccessRoute(user.role, "/design-queue"),
  );
  const designBadgeQuery = useQuery({
    queryKey: ["design-queue"],
    queryFn: () => apiClient.request<{ data: Array<{ id: string }> }>("/design/queue"),
    enabled: canReadDesignSidebar,
    staleTime: 25_000,
  });

  const canReadOrdersSidebar = Boolean(
    user?.id
    && user.permissions.includes("orders:read")
    && canRoleAccessRoute(user.role, "/orders")
    && user.role !== "DESIGNER",
  );
  const ordersBadgeQuery = useQuery({
    queryKey: ["sidebar-count", "orders", user?.id],
    queryFn: () => apiClient.request<{ pagination?: { total: number }; data: unknown[] }>("/orders?page=1&pageSize=1"),
    enabled: canReadOrdersSidebar,
    staleTime: 30_000,
  });

  const canReadInventorySidebar = Boolean(
    user?.id && user.permissions.includes("inventory:read") && canRoleAccessRoute(user.role, "/inventory"),
  );
  const inventoryBadgeQuery = useQuery({
    queryKey: ["sidebar-count", "inventory", user?.id],
    queryFn: () => apiClient.request<{ data: import("../../lib/api").InventoryOverviewData }>("/inventory/overview"),
    enabled: canReadInventorySidebar,
    staleTime: 30_000,
  });

  const canReadFloorInventorySidebar = Boolean(
    user?.id
    && user.permissions.includes("floor-inventory:read")
    && canRoleAccessRoute(user.role, "/floor-inventory")
    && !["PRINT_OPERATOR", "GARMENT_OPERATOR", "DESIGNER"].includes(user.role),
  );
  const floorInventoryBadgeQuery = useQuery({
    queryKey: ["sidebar-count", "floor-inventory", user?.id],
    queryFn: () => apiClient.request<{ data: import("../../lib/api").FloorInventoryData }>("/inventory/floor-balances"),
    enabled: canReadFloorInventorySidebar,
    staleTime: 30_000,
  });

  const sidebarTickets = productionBadgeQuery.data?.data ?? [];
  const dashboardData = dashboardBadgeQuery.data?.data;
  const billingPendingCount = dashboardData?.roleData?.accounting
    ? dashboardData.roleData.accounting.uninvoicedCompletions
      + dashboardData.roleData.accounting.pendingDepositInvoices
      + dashboardData.roleData.accounting.chequesInTransit
      + dashboardData.roleData.accounting.overdueInvoices
    : (dashboardData?.roleData?.accountingSummary?.overdueInvoices ?? 0);

  const inventoryActionableCount = inventoryBadgeQuery.data?.data
    ? inventoryBadgeQuery.data.data.balances.filter((b) => b.lowStock).length
      + inventoryBadgeQuery.data.data.damageRequests.filter((r) => r.status === "PENDING").length
      + inventoryBadgeQuery.data.data.stockCounts.filter((r) => r.status === "PENDING").length
    : 0;

  const floorInventoryActionableCount = floorInventoryBadgeQuery.data?.data
    ? floorInventoryBadgeQuery.data.data.balances.filter((b) => b.lowStock).length
      + floorInventoryBadgeQuery.data.data.incomingTransfers.filter((t) => t.status === "IN_TRANSIT").length
    : 0;

  const badgeCountByPath: Partial<Record<string, number>> = {
    "/orders": ordersBadgeQuery.data?.pagination?.total ?? dashboardData?.kpis.activeOrders ?? 0,
    "/design-queue": designBadgeQuery.data?.data.length ?? dashboardData?.roleData?.designer?.assignedCount ?? 0,
    "/floor-tickets": sidebarTickets.filter((ticket) =>
      ["QUEUED", "ASSIGNED", "WAITING", "WAITING_MATERIALS"].includes(ticket.status),
    ).length,
    "/floor-in-production": sidebarTickets.filter((ticket) => ["IN_PROGRESS", "PAUSED"].includes(ticket.status)).length,
    "/floor-completed": sidebarTickets.filter((ticket) => ticket.status === "COMPLETED").length,
    "/output-logger": sidebarTickets.filter((ticket) =>
      (ticket.outputs ?? []).some((entry) => Number(entry.scrapQuantity ?? 0) > 0),
    ).length,
    "/floor-inventory": floorInventoryActionableCount,
    "/inventory": inventoryActionableCount,
    "/billing": billingPendingCount,
    "/alerts": unreadCount,
  };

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
          if (eventName === "notification.created") {
            const incoming = payload as UserNotification | null;
            if (incoming && incoming.id && !incoming.readAt) {
              setRealtimeAlerts((prev) => [
                incoming,
                ...prev.filter((item) => item.id !== incoming.id),
              ]);
              setPausedOnPath(null);
            }
            void queryClient.invalidateQueries({ queryKey: ["notifications", user.id, "list"] });
            void queryClient.invalidateQueries({ queryKey: ["notifications", user.id, "alerts"] });
            void queryClient.invalidateQueries({ queryKey: ["dashboard", user.id] });
            void queryClient.invalidateQueries({ queryKey: ["orders"] });
            void queryClient.invalidateQueries({ queryKey: ["production"] });
            void queryClient.invalidateQueries({ queryKey: ["production-tickets"] });
            void queryClient.invalidateQueries({ queryKey: ["design-queue"] });
            void queryClient.invalidateQueries({ queryKey: ["sidebar-count"] });
          }
          if (eventName === "notification.read") {
            void queryClient.invalidateQueries({ queryKey: ["notifications", user.id, "list"] });
            void queryClient.invalidateQueries({ queryKey: ["notifications", user.id, "alerts"] });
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
    const syncDrafts = () => setPendingDrafts(listActionDrafts(user?.id));
    syncDrafts();
    window.addEventListener(ACTION_DRAFTS_EVENT, syncDrafts);
    window.addEventListener("storage", syncDrafts);
    return () => {
      window.removeEventListener(ACTION_DRAFTS_EVENT, syncDrafts);
      window.removeEventListener("storage", syncDrafts);
    };
  }, [user?.id]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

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
    setProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const closeProfileMenu = (event: PointerEvent) => {
      if (event.target instanceof Node && !profileMenuRef.current?.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileMenuOpen(false);
    };
    document.addEventListener("pointerdown", closeProfileMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeProfileMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileMenuOpen]);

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

  function submitQuickSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = quickSearch.trim();
    if (!term) return;
    guardedNavigate(`/orders?search=${encodeURIComponent(term)}`);
    setQuickSearch("");
  }

  function notificationLink(notification: UserNotification): string {
    const link = notification.link ?? "/alerts";
    return link.startsWith("/") && !link.startsWith("//") ? link : "/alerts";
  }

  const isAllowedForUserRole = (item: UserNotification) => {
    if (user?.role === "ACCOUNTANT") {
      if (
        [
          "DEPOSIT_INVOICE_ISSUED",
          "FINAL_INVOICE_ISSUED",
          "PAYMENT_RECORDED",
          "CHEQUE_BOUNCED",
          "ORDER_CANCELLATION_SETTLED",
          "INVOICE_OVERDUE_REMINDER",
          "INVOICE_DUE_SOON_REMINDER",
          "ORDER_CREDIT_OVERDUE_SUMMARY",
          "ORDER_DELIVERED_AND_CLOSED",
          "FINANCE_RECEIPT_CONFIRMED",
          "ORDER_PAYMENT_HOLD_UPDATED",
          "ORDER_DISPATCHED_TO_CLIENT",
        ].includes(item.type)
      ) {
        return true;
      }
      if (item.type === "ORDER_STATUS_CHANGED") {
        const msg = item.messageEn.toUpperCase();
        return (
          msg.includes("QUOTED") ||
          msg.includes("DEPOSIT PENDING") ||
          msg.includes("PRODUCTION COMPLETED") ||
          msg.includes("CANCELLED")
        );
      }
      return false;
    }
    return true;
  };

  const unreadNotificationsMap = new Map<string, UserNotification>();
  for (const item of realtimeAlerts) {
    if (!item.readAt && isAllowedForUserRole(item)) unreadNotificationsMap.set(item.id, item);
  }
  for (const item of notifications) {
    if (!item.readAt && isAllowedForUserRole(item)) {
      unreadNotificationsMap.set(item.id, item);
    } else {
      unreadNotificationsMap.delete(item.id);
    }
  }
  const unreadModalAlerts = Array.from(unreadNotificationsMap.values());
  const isNotificationPage = location.pathname === "/alerts";
  const isModalPausedOnCurrentPage = Boolean(pausedOnPath && location.pathname === pausedOnPath);
  const visibleModalAlerts = isNotificationPage || isModalPausedOnCurrentPage ? [] : unreadModalAlerts;

  // Re-open the modal automatically whenever the user navigates away from the opened destination page.
  useEffect(() => {
    if (pausedOnPath && location.pathname !== pausedOnPath) {
      setPausedOnPath(null);
    }
  }, [location.pathname, pausedOnPath]);

  // After a decision/action completes on the opened destination page, re-display the modal if unread alerts remain.
  useEffect(() => {
    const unsubscribe = queryClient.getMutationCache().subscribe((event) => {
      if (event.type !== "updated" || event.mutation.state.status !== "success") return;
      if (pausedOnPath && location.pathname === pausedOnPath) {
        setPausedOnPath(null);
      }
    });
    return () => unsubscribe();
  }, [location.pathname, pausedOnPath, queryClient]);

  const newestVisibleAlert = visibleModalAlerts[0] ?? null;
  useEffect(() => {
    if (!newestVisibleAlert) {
      stopActionAlertSpeech();
      return;
    }
    const title = language === "am" ? newestVisibleAlert.titleAm : newestVisibleAlert.titleEn;
    const message = language === "am" ? newestVisibleAlert.messageAm : newestVisibleAlert.messageEn;
    const announce = () => {
      playActionAlertSound();
      speakActionAlert(`${title}. ${message}`, language);
    };
    announce();
    const repeatId = window.setInterval(announce, 30_000);
    return () => {
      window.clearInterval(repeatId);
      stopActionAlertSpeech();
    };
  }, [newestVisibleAlert?.id, language, newestVisibleAlert?.titleEn, newestVisibleAlert?.titleAm, newestVisibleAlert?.messageEn, newestVisibleAlert?.messageAm]);

  // A new alert never locks the workspace. The first pointer movement/click outside
  // the alert card takes the user to their inbox, where the acknowledgement is recorded.
  useEffect(() => {
    if (!visibleModalAlerts.length || isNotificationPage) {
      alertRedirectedRef.current = false;
      return;
    }
    const routeToInbox = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".action-alert-confirm-card")) return;
      if (alertRedirectedRef.current) return;
      alertRedirectedRef.current = true;
      setPausedOnPath("/alerts");
      guardedNavigate("/alerts");
    };
    document.addEventListener("pointermove", routeToInbox, true);
    document.addEventListener("pointerdown", routeToInbox, true);
    document.addEventListener("keydown", routeToInbox, true);
    return () => {
      document.removeEventListener("pointermove", routeToInbox, true);
      document.removeEventListener("pointerdown", routeToInbox, true);
      document.removeEventListener("keydown", routeToInbox, true);
    };
  }, [visibleModalAlerts.length, isNotificationPage, guardedNavigate]);

  function replayAlertAudio(alert: UserNotification) {
    const title = language === "am" ? alert.titleAm : alert.titleEn;
    const message = language === "am" ? alert.messageAm : alert.messageEn;
    playActionAlertSound();
    speakActionAlert(`${title}. ${message}`, language);
  }

  function handleOpenModalAlert(alert: UserNotification, targetPath: string) {
    setRealtimeAlerts((prev) => prev.filter((item) => item.id !== alert.id));
    setPausedOnPath(targetPath);
    guardedNavigate(targetPath);
    void markNotificationRead(alert);
  }

  function handleResolveModalAlert(alert: UserNotification) {
    setRealtimeAlerts((prev) => prev.filter((item) => item.id !== alert.id));
    void markNotificationRead(alert);
  }

  async function handleMarkAllModalRead() {
    setMarkingAllModalRead(true);
    try {
      setRealtimeAlerts([]);
      setPausedOnPath(null);
      await markAllNotificationsRead();
    } finally {
      setMarkingAllModalRead(false);
    }
  }

  function navLink(path: string, title: TranslationKey) {
    const routeMetadata = workspaceRoutes.find((item) => item.path === path);
    if (!canUserAccessRoute(user, routeMetadata)) return null;
    const Icon = iconByPath[path] ?? UserRound;
    const hasBadge = path in badgeCountByPath;
    const badgeCount = hasBadge ? Math.max(0, Number(badgeCountByPath[path] ?? 0)) : null;
    return (
      <NavLink
        key={path}
        to={path}
        className={({ isActive }) =>
          `nav-link${isActive || isActivePath(location.pathname, path) ? " active" : ""}`
        }
        aria-current={isActivePath(location.pathname, path) ? "page" : undefined}
        aria-label={badgeCount !== null ? `${text(title)} (${badgeCount})` : text(title)}
        title={text(title)}
        end={path === "/dashboard" || path === "/orders" || path === "/clients"}
        onClick={(event) => {
          event.preventDefault();
          if (isMobile) setMobileNavOpen(false);
          guardedNavigate(path);
        }}
      >
        <Icon size={18} aria-hidden="true" />
        <span className="nav-link-label">{text(title)}</span>
        {badgeCount !== null && (
          <span className={`nav-badge${badgeCount === 0 ? " is-zero" : ""}`}>
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        )}
      </NavLink>
    );
  }

  return (
    <div className={`workspace-shell${isFloorUser ? " floor-workspace" : ""}${sidebarCollapsed ? " sidebar-collapsed" : ""}${mobileNavOpen ? " mobile-nav-open" : ""}`}>
      <aside className="workspace-sidebar">
        <div className="sidebar-header">
          <Link
            className="shell-brand"
            to="/dashboard"
            aria-label="Taza Operations home"
            onClick={(event) => {
              event.preventDefault();
              guardedNavigate("/dashboard");
            }}
          >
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
            onClick={() => guardAction(() => void handleSignOut())}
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
            {canRoleAccessRoute(user?.role, "/orders") && user?.permissions.includes("orders:read") && (
              <form className="topbar-quick-search" onSubmit={submitQuickSearch} role="search">
                <Search size={15} aria-hidden="true" />
                <input
                  aria-label={text("quickSearchPlaceholder")}
                  placeholder={text("quickSearchPlaceholder")}
                  value={quickSearch}
                  onChange={(event) => setQuickSearch(event.target.value)}
                />
              </form>
            )}
            <div
              className="topbar-clock"
              aria-live="off"
              title={formatDateForUser(now, language, user?.preferences.calendarMode ?? "GREGORIAN", "fullDate")}
            >
              <Calendar size={14} aria-hidden="true" />
              <span className="topbar-clock-date">
                {formatDateForUser(now, language, user?.preferences.calendarMode ?? "GREGORIAN", "date")}
              </span>
              <span className="topbar-clock-sep" aria-hidden="true">·</span>
              <Clock3 size={14} aria-hidden="true" />
              <time className="topbar-clock-time" dateTime={now.toISOString()}>
                {formatDateForUser(now, language, user?.preferences.calendarMode ?? "GREGORIAN", "digitalTime")}
              </time>
            </div>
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
            <div className="topbar-profile-menu" ref={profileMenuRef}>
              <button className="topbar-profile" type="button" title={text("accountMenu")} aria-label={text("accountMenu")} aria-expanded={profileMenuOpen} aria-haspopup="menu" onClick={() => setProfileMenuOpen((open) => !open)}>
                <span className="avatar avatar-small">{user?.avatarData ? <img src={user.avatarData} alt="" /> : <UserRound size={19} aria-hidden="true" />}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              {profileMenuOpen && (
                <div className="profile-dropdown" role="menu">
                  {user?.permissions.includes("profile:read") && <Link role="menuitem" to="/profile" onClick={(e) => { e.preventDefault(); setProfileMenuOpen(false); guardedNavigate("/profile"); }}><UserRound size={16}/>{text("myProfile")}</Link>}
                  {user?.permissions.includes("settings:read") && <Link role="menuitem" to="/settings" onClick={(e) => { e.preventDefault(); setProfileMenuOpen(false); guardedNavigate("/settings"); }}><Settings size={16}/>{text("settings")}</Link>}
                  {user?.permissions.includes("notifications:read") && <Link role="menuitem" to="/alerts" onClick={(e) => { e.preventDefault(); setProfileMenuOpen(false); guardedNavigate("/alerts"); }}><Bell size={16}/>{text("notifications")}</Link>}
                  {canUserAccessRoute(user, workspaceRoutes.find((r) => r.path === "/audit-log")) && <Link role="menuitem" to="/audit-log" onClick={(e) => { e.preventDefault(); setProfileMenuOpen(false); guardedNavigate("/audit-log"); }}><FileClock size={16}/>{text("auditLog")}</Link>}
                  <button role="menuitem" type="button" onClick={() => guardAction(() => void handleSignOut())}><LogOut size={16}/>{text("logout")}</button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="workspace-content">
          {isOffline && (
            <div className="offline-banner" role="status">
              <WifiOff size={16} aria-hidden="true" />
              <span>{text("offlineNotice")}</span>
            </div>
          )}
          <ActionAlertOverlay
            alerts={visibleModalAlerts}
            language={language}
            calendarMode={user?.preferences.calendarMode ?? "GREGORIAN"}
            markingAllRead={markingAllModalRead}
            onOpenAlert={handleOpenModalAlert}
            onResolveAlert={handleResolveModalAlert}
            onMarkAllRead={() => void handleMarkAllModalRead()}
            onReplayAudio={replayAlertAudio}
          />
          {pendingDrafts.length > 0 && pendingDrafts[0] && location.pathname !== pendingDrafts[0].route && (
            <div className="pending-draft-bar" role="status">
              <span>
                <strong>{text("pendingDraftsQueueLabel")} ({pendingDrafts.length}):</strong>{" "}
                {pendingDrafts[0].title} —{" "}
                {language === "am" ? pendingDrafts[0].suggestionAm : pendingDrafts[0].suggestionEn}
              </span>
              <button
                type="button"
                className="secondary-button compact-btn"
                onClick={() => navigate(pendingDrafts[0]!.route)}
              >
                {text("incompleteActionContinue")}
              </button>
            </div>
          )}
          <CountdownAccountabilityWatcher language={language} onNavigate={guardedNavigate} />
          <Outlet />
        </main>
      </div>
      <DeveloperFooter language={language} />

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
            const routeMeta = workspaceRoutes.find((routeItem) => routeItem.path === item.path);
            if (!canUserAccessRoute(user, routeMeta)) return null;
            const Icon = iconByPath[item.path];
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={(event) => {
                  event.preventDefault();
                  guardedNavigate(item.path);
                }}
                className={({ isActive }) =>
                  `floor-nav-link${isActive || isActivePath(location.pathname, item.path) ? " active" : ""}`
                }
              >
                {Icon && <Icon size={19} aria-hidden="true" />}
                <span>{text(item.title)}</span>
                {Number(badgeCountByPath[item.path] ?? 0) > 0 && (
                  <span className="floor-nav-badge" aria-hidden="true">
                    {Number(badgeCountByPath[item.path]) > 99 ? "99+" : badgeCountByPath[item.path]}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}
