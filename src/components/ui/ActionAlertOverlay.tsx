import { ArrowRight, BellRing, CheckCheck, Volume2 } from "lucide-react";
import type { UserNotification } from "../../lib/api";
import { formatDateForUser, type CalendarPreference } from "../../lib/dateFormat";
import { translate, type Language } from "../../lib/translations";

function normalizePath(path: string | null | undefined): string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return "/alerts";
  return path.split("?")[0] || "/alerts";
}

export function ActionAlertOverlay({
  alerts,
  language,
  calendarMode,
  markingAllRead,
  onOpenAlert,
  onMarkAllRead,
  onReplayAudio,
}: {
  alerts: UserNotification[];
  language: Language;
  calendarMode: CalendarPreference;
  markingAllRead: boolean;
  onOpenAlert: (alert: UserNotification, targetPath: string) => void;
  onMarkAllRead: () => void;
  onReplayAudio: (alert: UserNotification) => void;
}) {
  if (alerts.length === 0) return null;

  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const newestAlert = alerts[0]!;

  return (
    <div
      className="action-alert-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="action-alert-title"
    >
      <div className="action-alert-modal">
        <div className="action-alert-header">
          <div className="action-alert-top-row">
            <span className="action-lock-pill">
              <BellRing size={15} aria-hidden="true" />
              {text("unreadNotificationsTitle")} ({alerts.length})
            </span>
            <button
              type="button"
              className="secondary-button compact-btn"
              onClick={() => onReplayAudio(newestAlert)}
            >
              <Volume2 size={15} aria-hidden="true" />
              <span>{text("actionAlertSpeakBtn")}</span>
            </button>
          </div>
          <h2 id="action-alert-title">{text("unreadNotificationsTitle")}</h2>
          <p className="muted-copy">{text("unreadNotificationsSubtitle")}</p>
        </div>

        <ul className="action-alert-list">
          {alerts.map((alert) => {
            const title = language === "am" ? alert.titleAm : alert.titleEn;
            const message = language === "am" ? alert.messageAm : alert.messageEn;
            const targetPath = normalizePath(alert.link);
            return (
              <li className="action-alert-item" key={alert.id}>
                <div className="action-alert-item-copy">
                  <strong>{title}</strong>
                  <p>{message}</p>
                  <small>
                    {formatDateForUser(alert.createdAt, language, calendarMode, "dateTime")}
                  </small>
                </div>
                <button
                  type="button"
                  className="primary-button compact-btn"
                  disabled={markingAllRead}
                  onClick={() => onOpenAlert(alert, targetPath)}
                >
                  <span>{text("openNotificationBtn")}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="action-alert-footer">
          <button
            type="button"
            className="secondary-button"
            disabled={markingAllRead}
            onClick={onMarkAllRead}
          >
            <CheckCheck size={16} aria-hidden="true" />
            <span>{text("markAllRead")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
