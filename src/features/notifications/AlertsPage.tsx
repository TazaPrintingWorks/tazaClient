import { AccountSectionTabs } from "../../components/layout/AccountSectionTabs";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, Clock3, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { useSession } from "../../auth/SessionContext";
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

  const notifications = notificationsQuery.data?.data ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const canRunReminders = user?.permissions.includes("audit:read") ?? false;
  const [reminderNotice, setReminderNotice] = useState("");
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
      await notificationsQuery.refetch();
    }
  }

  /** Marks every notification for the current user as read. */
  async function markAllAsRead() {
    try {
      await apiClient.request("/notifications/read-all", { method: "PATCH" });
      await refreshNotificationViews();
    } catch {
      await notificationsQuery.refetch();
    }
  }

  /** Accepts only same-origin application paths stored by the server. */
  function safeNotificationLink(notification: UserNotification): string {
    const link = notification.link ?? "/alerts";
    return link.startsWith("/") && !link.startsWith("//") ? link : "/alerts";
  }

  /** Formats dates consistently with the Addis Ababa operating timezone. */
  function formatCreatedAt(value: string): string {
    return formatDateForUser(value, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime");
  }

  return (
    <div className="page-stack alerts-page">
      <AccountSectionTabs language={language} />
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{text("operations")}</p>
          <h2>{text("alerts")}</h2>
          <p>{text("alertsDescription")}</p>
        </div>
        <div className="order-header-actions">
          {canRunReminders && (
            <button
              className="secondary-button"
              type="button"
              disabled={reminderMutation.isPending}
              onClick={() => void reminderMutation.mutate()}
            >
              <RefreshCw size={15} /> {text("runReminders")}
            </button>
          )}
          {unreadCount > 0 && (
            <button className="secondary-button" type="button" onClick={() => void markAllAsRead()}>
              <CheckCheck size={16} /> {text("markAllRead")}
            </button>
          )}
        </div>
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
      ) : notifications.length === 0 ? (
        <section className="content-card alerts-empty">
          <Bell size={25} />
          <strong>{text("noNotifications")}</strong>
          <p>{text("notificationsWillAppear")}</p>
        </section>
      ) : (
        <section className="content-card alerts-list" aria-label={text("notifications")}>
          {notifications.map((notification) => {
            const isRead = Boolean(notification.readAt);
            const title = language === "am" ? notification.titleAm : notification.titleEn;
            const message = language === "am" ? notification.messageAm : notification.messageEn;
            return (
              <article className={`alerts-row${isRead ? " is-read" : " is-unread"}`} key={notification.id}>
                <span className="alerts-row-marker" aria-hidden="true" />
                <div className="alerts-row-copy">
                  <strong>{title}</strong>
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
      )}
    </div>
  );
}
