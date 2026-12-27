import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { IconChevronDown, IconLogout, IconWifiOff, IconRefresh } from "@tabler/icons-react";

import "./DashboardLayout.css";
import Header from "./Header";
import Tooltip from "../component/tooltip/Tooltip";
import DeveloperAttribution from "../component/developerAttribution/DeveloperAttribution";
import useAuth from "../hooks/useAuth";
import useTranslation from "../hooks/useTranslation";
import routeList from "../routes/routeList";
import dispatcher from "@/utils/dispatcher";
import axiosInstance from "@/api/axiosInstance";
import { selectUnreadCount } from "@/stateManagement/slices/notification/notificationSlice";

const MOBILE_BREAKPOINT = 768;
const SIDEBAR_STORAGE_KEY = "ita_sidebar_width";
const DEFAULT_SIDEBAR_WIDTH = 276;
const MIN_EXPANDED_WIDTH = 240;
const MAX_SIDEBAR_WIDTH = 380;
const COLLAPSED_WIDTH = 80;
const SNAP_COLLAPSE_THRESHOLD = 140;

function readSavedSidebarWidth() {
  try {
    const raw = Number(localStorage.getItem(SIDEBAR_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= MIN_EXPANDED_WIDTH && raw <= MAX_SIDEBAR_WIDTH) {
      return raw;
    }
  } catch {
    // Ignore storage read errors.
  }
  return DEFAULT_SIDEBAR_WIDTH;
}

const DashboardLayout = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();

  const { isAuthenticated, user, logout } = useAuth();
  const { lang, t } = useTranslation();
  const unreadAlerts = useSelector(selectUnreadCount);
  const [workflowCounts, setWorkflowCounts] = useState({
    design_queue: 0,
    production_queue: 0,
    in_production_count: 0,
    defect_count: 0,
    completed_design: 0,
    completed_productions: 0,
    finance_pending_count: 0,
  });

  const [sidebarOpen, setSidebarOpen] = useState(
    () => window.innerWidth >= MOBILE_BREAKPOINT,
  );
  const [sidebarWidth, setSidebarWidth] = useState(readSavedSidebarWidth);
  const [isResizing, setIsResizing] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [networkAlert, setNetworkAlert] = useState(() =>
    typeof navigator !== "undefined" && navigator.onLine === false
      ? "You are currently offline. Some data may not load until your connection returns."
      : "",
  );
  const dragStartRef = useRef({ active: false });
  const containerRef = useRef(null);
  const navListRef = useRef(null);

  const currentRole = user?.role || "guest";

  useEffect(() => {
    if (isAuthenticated) dispatcher(dispatch, currentRole);
  }, [dispatch, isAuthenticated, currentRole]);

  const fetchWorkflowCounts = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await axiosInstance.get("workflow/counts");
      if (res.data) {
        setWorkflowCounts({
          design_queue: Number(res.data.design_queue || 0),
          production_queue: Number(res.data.production_queue || 0),
          in_production_count: Number(res.data.in_production_count || 0),
          defect_count: Number(res.data.defect_count || 0),
          completed_design: Number(res.data.completed_design || 0),
          completed_productions: Number(res.data.completed_productions || 0),
          finance_pending_count: Number(res.data.finance_pending_count || 0),
        });
      }
    } catch {
      // Non-workflow or offline requests fail silently without blocking navigation.
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    axiosInstance
      .get("workflow/counts")
      .then((res) => {
        if (active && res.data) {
          setWorkflowCounts({
            design_queue: Number(res.data.design_queue || 0),
            production_queue: Number(res.data.production_queue || 0),
            in_production_count: Number(res.data.in_production_count || 0),
            defect_count: Number(res.data.defect_count || 0),
            completed_design: Number(res.data.completed_design || 0),
            completed_productions: Number(res.data.completed_productions || 0),
            finance_pending_count: Number(res.data.finance_pending_count || 0),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, location.pathname]);

  useEffect(() => {
    const onRefresh = () => fetchWorkflowCounts();
    window.addEventListener("taza:workflow-counts-refresh", onRefresh);
    return () => window.removeEventListener("taza:workflow-counts-refresh", onRefresh);
  }, [fetchWorkflowCounts]);

  // Clear Staff Dashboard view attribution when Admin returns to standard admin views
  useEffect(() => {
    if (
      ["/dashboard", "/users", "/attendance", "/settings/audit-logs"].some((p) =>
        location.pathname.startsWith(p),
      )
    ) {
      try {
        sessionStorage.removeItem("taza_staff_dashboard_view");
      } catch {
        // Ignore storage errors.
      }
    }
  }, [location.pathname]);

  useEffect(() => {
    const onOffline = () =>
      setNetworkAlert("Internet disconnected. Check your connection and retry.");
    const onOnline = () => setNetworkAlert("");
    const onNetworkStatus = (event) => {
      const detail = event?.detail || {};
      if (detail.online && detail.reachable !== false) {
        setNetworkAlert("");
      } else if (detail.message) {
        setNetworkAlert(detail.message);
      }
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    window.addEventListener("ita:network-status", onNetworkStatus);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("ita:network-status", onNetworkStatus);
    };
  }, []);

  useEffect(() => {
    let wasSmall = window.innerWidth < MOBILE_BREAKPOINT;

    const handleResize = () => {
      const isSmall = window.innerWidth < MOBILE_BREAKPOINT;

      if (isSmall !== wasSmall) {
        setSidebarOpen(!isSmall);
        wasSmall = isSmall;
      }
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleResizeStart = useCallback((e) => {
    if (window.innerWidth <= MOBILE_BREAKPOINT) return;
    e.preventDefault();
    dragStartRef.current = { active: true };
    setIsResizing(true);

    const handleMouseMove = (moveEvent) => {
      if (!dragStartRef.current.active) return;
      const x = moveEvent.clientX;
      if (x < SNAP_COLLAPSE_THRESHOLD) {
        setSidebarOpen(false);
      } else {
        const clamped = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_EXPANDED_WIDTH, x));
        setSidebarOpen(true);
        setSidebarWidth(clamped);
      }
    };

    const handleMouseUp = (upEvent) => {
      dragStartRef.current.active = false;
      setIsResizing(false);
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      const x = upEvent.clientX;
      if (x >= SNAP_COLLAPSE_THRESHOLD) {
        const clamped = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_EXPANDED_WIDTH, x));
        try {
          localStorage.setItem(SIDEBAR_STORAGE_KEY, String(clamped));
        } catch {
          // Ignore storage write errors.
        }
      }
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  }, []);

  const filteredRouteList = useMemo(() => {
    const normalizedRole = String(currentRole).toLowerCase();
    const roleFiltered = routeList
      .map((route) => {
        if (route.type === "group") {
          return route.roles?.map((r) => r.toLowerCase()).includes(normalizedRole)
            ? route
            : null;
        }
        if (route.dropDown) {
          const filteredChildren = route.dropDown.filter((child) =>
            child.roles.map((r) => r.toLowerCase()).includes(normalizedRole),
          );
          if (filteredChildren.length === 0) return null;
          return { ...route, dropDown: filteredChildren };
        }
        return route.roles?.map((r) => r.toLowerCase()).includes(normalizedRole)
          ? route
          : null;
      })
      .filter(Boolean);

    // Drop any empty group header that has no visible nav items directly after it
    return roleFiltered.filter((item, index, arr) => {
      if (item.type !== "group") return true;
      const next = arr[index + 1];
      return Boolean(next && next.type !== "group");
    });
  }, [currentRole]);

  const badgeValueFor = (badgeKey) => {
    if (!badgeKey) return null;
    if (badgeKey === "unread_alerts") return Number(unreadAlerts || 0);
    if (badgeKey === "design_queue") return workflowCounts.design_queue;
    if (badgeKey === "production_queue") return workflowCounts.production_queue;
    if (badgeKey === "in_production_count") return workflowCounts.in_production_count;
    if (badgeKey === "defect_count") return workflowCounts.defect_count;
    if (badgeKey === "completed_design") return workflowCounts.completed_design;
    if (badgeKey === "completed_productions") return workflowCounts.completed_productions;
    if (badgeKey === "finance_pending_count") return workflowCounts.finance_pending_count;
    return null;
  };

  const toggleSidebar = () => {
    setSidebarOpen((prev) => !prev);
  };

  const isActive = (path, exact = false) =>
    exact
      ? location.pathname === path
      : location.pathname === path || location.pathname.startsWith(`${path}/`);

  const toggleDropdown = (label) => {
    if (!sidebarOpen) setSidebarOpen(true);
    setOpenDropdown((prev) => (prev === label ? null : label));
  };

  const isDropdownActive = (dropDown) =>
    dropDown.some((child) => isActive(child.path, child.exact));

  useLayoutEffect(() => {
    const containerEl = containerRef.current;
    if (!containerEl) return;
    if (!sidebarOpen) {
      containerEl.style.setProperty("--sidebar-width", `${COLLAPSED_WIDTH}px`);
      return;
    }
    const navEl = navListRef.current;
    let maxRowWidth = Math.max(DEFAULT_SIDEBAR_WIDTH, sidebarWidth);
    if (navEl) {
      const labels = navEl.querySelectorAll(".menu-label, .submenu-link-label");
      labels.forEach((labelEl) => {
        const btn = labelEl.closest("button");
        if (!btn) return;
        const styles = window.getComputedStyle(btn);
        const padL = parseFloat(styles.paddingLeft || "16") || 16;
        const padR = parseFloat(styles.paddingRight || "16") || 16;
        const badge = btn.querySelector(".menu-badge");
        const badgeW = badge ? badge.getBoundingClientRect().width + 12 : 0;
        const arrow = btn.querySelector(".menu-arrow");
        const arrowW = arrow ? 24 : 0;
        const iconW = btn.querySelector(".menu-icon") ? 36 : 0;
        const needed = Math.ceil(padL + iconW + labelEl.scrollWidth + badgeW + arrowW + padR + 8);
        if (needed > maxRowWidth) maxRowWidth = needed;
      });
    }
    const clamped = Math.min(MAX_SIDEBAR_WIDTH, maxRowWidth);
    containerEl.style.setProperty("--sidebar-width", `${clamped}px`);
  }, [sidebarOpen, sidebarWidth, filteredRouteList, openDropdown, workflowCounts, lang]);

  const effectiveWidth = sidebarOpen ? sidebarWidth : COLLAPSED_WIDTH;

  const handleLogout = () => {
    try {
      sessionStorage.removeItem("taza_staff_dashboard_view");
    } catch {
      // Ignore storage errors.
    }
    logout();
  };

  return (
    <div
      ref={containerRef}
      className={`dashboard-container ${isResizing ? "is-resizing-sidebar" : ""}`}
      style={{ "--sidebar-width": `${effectiveWidth}px` }}
    >
      <aside className={`sidebar ${sidebarOpen ? "open" : "closed"}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand-row">
            <img
              src="/assets/taza-logo-white.png"
              alt="Taza Printing Works"
              className="sidebar-brand-logo"
            />
            <div className="sidebar-brand-copy">
              <h1>{t("Taza Printing Works")}</h1>
              <div>{t("Operation Panel")}</div>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <ul ref={navListRef} className="menu-list">
            {filteredRouteList.map((item) => {
              if (item.type === "group") {
                return (
                  <li key={`group-${item.label}`} className="sidebar-group-label">
                    <span>{t(item.label)}</span>
                  </li>
                );
              }

              if (item.dropDown) {
                return (
                  <li
                    key={item.label}
                    className={`menu-item${item.offset ? " menu-item--indented" : ""}`}
                  >
                    <Tooltip content={!sidebarOpen ? t(item.label) : ""} position="right">
                      <button
                        type="button"
                        className={`menu-link has-children ${
                          openDropdown === item.label ? "expanded" : ""
                        } ${isDropdownActive(item.dropDown) ? "active" : ""}`}
                        onClick={() => toggleDropdown(item.label)}
                      >
                        <span className="menu-icon">{item.icon}</span>
                        <span className="menu-label">{t(item.label)}</span>
                        <IconChevronDown size={16} className="menu-arrow" />
                      </button>
                    </Tooltip>

                    {openDropdown === item.label && (
                      <ul className="submenu-list">
                        {item.dropDown.map((child) => {
                          const childBadge = badgeValueFor(child.badgeKey);
                          return (
                            <li key={child.path}>
                              <button
                                type="button"
                                className={`submenu-link ${
                                  isActive(child.path, child.exact) ? "active" : ""
                                }`}
                                onClick={() => {
                                  navigate(child.path);
                                  if (window.innerWidth < MOBILE_BREAKPOINT) {
                                    setSidebarOpen(false);
                                  }
                                }}
                              >
                                <span className="submenu-link-label">{t(child.label)}</span>
                                {childBadge !== null && (
                                  <span
                                    className={`menu-badge${childBadge > 0 ? " has-items" : ""}`}
                                  >
                                    {childBadge}
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              }

              const badgeCount = badgeValueFor(item.badgeKey);

              return (
                <li
                  key={item.path}
                  className={`menu-item${item.offset ? " menu-item--indented" : ""}`}
                >
                  <Tooltip content={sidebarOpen ? t(item.label) : t(item.label)} position="right">
                    <button
                      type="button"
                      className={`menu-link ${isActive(item.path, item.exact) ? "active" : ""}`}
                      onClick={() => {
                        navigate(item.path);
                        if (window.innerWidth < MOBILE_BREAKPOINT) {
                          setSidebarOpen(false);
                        }
                      }}
                    >
                      <span className="menu-icon">{item.icon}</span>
                      <span className="menu-label">{t(item.label)}</span>
                      {badgeCount !== null && (
                        <span
                          className={`menu-badge${badgeCount > 0 ? " has-items" : ""}`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <Tooltip content={!sidebarOpen ? t("Logout") : ""} position="right">
            <button className="logout-btn" onClick={handleLogout}>
              <IconLogout />
              <span>{t("Logout")}</span>
            </button>
          </Tooltip>
        </div>

        <div
          className="sidebar-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label="Drag to resize sidebar"
          title="Drag to resize sidebar"
          onMouseDown={handleResizeStart}
        />
      </aside>

      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={toggleSidebar}></div>
      )}

      <main className="main-content">
        <Header toggleSidebar={toggleSidebar} />
        {networkAlert && (
          <div className="ita-network-banner" role="alert">
            <div className="ita-network-banner__msg">
              <IconWifiOff size={18} />
              <span>{networkAlert}</span>
            </div>
            <div className="ita-network-banner__actions">
              <button
                type="button"
                className="ita-network-banner__btn"
                onClick={() => {
                  setNetworkAlert("");
                  if (isAuthenticated) {
                    dispatcher(dispatch, currentRole);
                    fetchWorkflowCounts();
                  }
                }}
              >
                <IconRefresh size={14} /> Retry
              </button>
              <button
                type="button"
                className="ita-network-banner__dismiss"
                onClick={() => setNetworkAlert("")}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}
        <section className="page-content">
          <div className="page-content-inner">
            <Outlet />
          </div>
          <footer className="page-global-footer">
            <DeveloperAttribution />
          </footer>
        </section>
      </main>
    </div>
  );
};

export default DashboardLayout;
