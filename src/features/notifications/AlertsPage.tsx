import { AccountSectionTabs } from "../../components/layout/AccountSectionTabs";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, Clock3, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { useSession } from "../../auth/SessionContext";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showErrorToast, showSuccessToast } from "../../components/ui/ToastProvider";
import {
  apiClient,
  type NotificationListResponse,
  type UserNotification,
} from "../../lib/api";
import { translate, type Language } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";

/** Displays the signed-in user's persistent, private notification history. */
export function AlertsPage({ language }: { language: Language }) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const queryKey = ["notifications", user?.id, "alerts"] as const;

  const notificationsQuery = useQuery({
    queryKey,
    queryFn: () => apiClient.request<NotificationListResponse>("/notifications?limit=100"),
    enabled: Boolean(user?.id),
    staleTime: 15_000,
    refetchInterval: 60_000,
  });

  const acknowledgedOnVisitRef = useRef(false);
  useEffect(() => {
    if (!notificationsQuery.data || acknowledgedOnVisitRef.current || !user?.id) return;
    acknowledgedOnVisitRef.current = true;
    void apiClient.request("/notifications/acknowledge-visible", { method: "POST" })
      .then(async () => {
        await queryClient.invalidateQueries({ queryKey: ["notifications", user.id] });
      })
      .catch(() => { acknowledgedOnVisitRef.current = false; });
  }, [notificationsQuery.data, queryClient, user?.id]);

  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const canRunReminders = user?.permissions.includes("audit:read") ?? false;
  const [reminderNotice, setReminderNotice] = useState("");
  const [filterTab, setFilterTab] = useState<"ALL" | "UNREAD" | "CRITICAL">("ALL");

  const isCriticalNotification = (notification: UserNotification) =>
    /LOW_STOCK|OUT_OF_STOCK|OVERDUE|BOUNCED|REJECTED|CHANGES_REQUESTED|ON_HOLD|PAUSE|DAMAGE|CANCEL/i.test(notification.type);

  const filteredNotifications = notifications.filter((notification) => {
    if (filterTab === "UNREAD") return !notification.readAt;
    if (filterTab === "CRITICAL") return isCriticalNotification(notification);
    return true;
  });
  const criticalCount = notifications.filter(isCriticalNotification).length;
  const { page, setPage, totalPages, pagedItems: pagedNotifications } = usePagination(
    filteredNotifications,
    12,
    filterTab,
  );
  const reminderMutation = useMutation({
    mutationFn: () => apiClient.request<{
      data: {
        stalledApprovalNotificationsSent: number;
        overdueInvoiceNotificationsSent: number;
      };
    }>("/notifications/reminders/run", { method: "POST" }),
    onSuccess: async (result) => {
      await refreshNotificationViews();
      const total = result.data.stalledApprovalNotificationsSent + result.data.overdueInvoiceNotificationsSent;
      setReminderNotice(`${text("remindersRunComplete")} (${total})`);
      showSuccessToast(`${text("remindersRunComplete")} (${total})`);
    },
  });

  /** Invalidates all notification views after a successful read-state change. */
  async function refreshNotificationViews() {
    await queryClient.invalidateQueries({ queryKey: ["notifications", user?.id] });
  }

  /** Marks one notification as read without affecting other users' inboxes. */
  async function markOneAsRead(notification: UserNotification) {
    if (notification.readAt) return;
    try {
      await apiClient.request(`/notifications/${notification.id}/read`, { method: "PATCH" });
      await refreshNotificationViews();
    } catch {
      showErrorToast(text("loadFailed"));
      await notificationsQuery.refetch();
    }
  }

  /** Marks every notification for the current user as read. */
  async function markAllAsRead() {
    try {
      await apiClient.request("/notifications/read-all", { method: "PATCH" });
      await refreshNotificationViews();
    } catch {
      showErrorToast(text("loadFailed"));
      await notificationsQuery.refetch();
    }
  }

  /** Accepts only same-origin application paths stored by the server. */
  function safeNotificationLink(notification: UserNotification): string {
    const link = notification.link ?? "/alerts";
    if (!link.startsWith("/") || link.startsWith("//")) return "/alerts";
    const match = /^\/floor-tickets\/([^/?#]+)$/.exec(link.split("?")[0] ?? "");
    if (match) {
      return `/floor-tickets?ticketId=${encodeURIComponent(match[1])}`;
    }
    return link;
  }

  /** Formats dates consistently with the Addis Ababa operating timezone. */
  function formatCreatedAt(value: string): string {
    return formatDateForUser(value, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime");
  }

  return (
    <div className="page-stack alerts-page">
      <AccountSectionTabs language={language} />
      <PageHeader
        eyebrow={text("operations")}
        title={text("alerts")}
        subtitle={text("alertsDescription")}
        secondaryActions={
          canRunReminders ? (
            <button
              className="secondary-button"
              type="button"
              disabled={reminderMutation.isPending}
              onClick={() => void reminderMutation.mutate()}
            >
              <RefreshCw size={15} /> {text("runReminders")}
            </button>
          ) : undefined
        }
        primaryAction={
          unreadCount > 0 ? (
            <button className="secondary-button" type="button" onClick={() => void markAllAsRead()}>
              <CheckCheck size={16} /> {text("markAllRead")}
            </button>
          ) : undefined
        }
      />

      <div className="order-section-tabs" role="tablist" aria-label={text("alerts")}>
        <button
          type="button"
          role="tab"
          aria-selected={filterTab === "UNREAD"}
          className={`order-section-tab${filterTab === "UNREAD" ? " active" : ""}`}
          onClick={() => setFilterTab("UNREAD")}
        >
          {text("alertsUnreadTab")} ({unreadCount})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filterTab === "ALL"}
          className={`order-section-tab${filterTab === "ALL" ? " active" : ""}`}
          onClick={() => setFilterTab("ALL")}
        >
          {text("alertsAllTab")} ({notifications.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filterTab === "CRITICAL"}
          className={`order-section-tab${filterTab === "CRITICAL" ? " active" : ""}`}
          onClick={() => setFilterTab("CRITICAL")}
        >
          {text("alertsCriticalTab")} ({criticalCount})
        </button>
      </div>

      {reminderNotice && <p className="form-feedback success" role="status">{reminderNotice}</p>}

      <section className="content-card alerts-summary" aria-live="polite">
        <div className="alerts-summary-icon"><Bell size={18} /></div>
        <div>
          <strong>{unreadCount.toLocaleString(language === "am" ? "am-ET" : "en-ET")}</strong>
          <span>{text("unreadNotifications")}</span>
        </div>
        <span className="alerts-summary-total">
          {(notificationsQuery.data?.data.length ?? 0).toLocaleString(language === "am" ? "am-ET" : "en-ET")} {text("recentNotifications")}
        </span>
      </section>

      {notificationsQuery.isPending ? (
        <section className="content-card state-message" role="status">
          <span className="loading-mark" />
          <p>{text("loading")}</p>
        </section>
      ) : notificationsQuery.error ? (
        <section className="content-card state-message state-error" role="alert">
          <p>{text("loadFailed")}</p>
          <button className="secondary-button" type="button" onClick={() => void notificationsQuery.refetch()}>
            {text("retry")}
          </button>
        </section>
      ) : filteredNotifications.length === 0 ? (
        <section className="content-card alerts-empty">
          <Bell size={25} />
          <strong>{text("noNotifications")}</strong>
          <p>{text("notificationsWillAppear")}</p>
        </section>
      ) : (
        <>
          <section className="content-card alerts-list" aria-label={text("notifications")}>
            {pagedNotifications.map((notification) => {
              const isRead = Boolean(notification.readAt);
              const isCritical = isCriticalNotification(notification);
              const title = language === "am" ? notification.titleAm : notification.titleEn;
              const message = language === "am" ? notification.messageAm : notification.messageEn;
              return (
                <article className={`alerts-row${isRead ? " is-read" : " is-unread"}`} key={notification.id}>
                  <span className="alerts-row-marker" aria-hidden="true" />
                  <div className="alerts-row-copy">
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <strong>{title}</strong>
                      {isCritical && <StatusBadge label={text("alertsCriticalTab")} tone="crimson" icon="warning" />}
                    </div>
                    <p>{message}</p>
                    <small><Clock3 size={12} /> {formatCreatedAt(notification.createdAt)}</small>
                  </div>
                  <div className="alerts-row-actions">
                    <Link
                      className="alerts-open-link"
                      to={safeNotificationLink(notification)}
                      onClick={() => void markOneAsRead(notification)}
                    >
                      {text("openNotification")}
                    </Link>
                    {!isRead && (
                      <button
                        className="alerts-read-button"
                        type="button"
                        aria-label={text("markRead")}
                        title={text("markRead")}
                        onClick={() => void markOneAsRead(notification)}
                      >
                        <Check size={15} />
                        <span>{text("markRead")}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
