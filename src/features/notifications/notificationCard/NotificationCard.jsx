import {
  IconAlertTriangle,
  IconArrowRight,
  IconBell,
  IconChecklist,
  IconCurrencyDollar,
  IconDatabase,
  IconFingerprint,
  IconLock,
  IconPackageImport,
  IconVolume,
} from "@tabler/icons-react";
import Tooltip from "../../../component/tooltip/Tooltip";
import useAuth from "../../../hooks/useAuth";
import { replaySpeech } from "../../../services/notificationAudioService";

import "./NotificationCard.css";

const typeConfig = {
  LOW_STOCK: { icon: IconPackageImport, color: "var(--error)" },
  OUT_OF_STOCK: { icon: IconPackageImport, color: "var(--error)" },
  PAYMENT_FOLLOW_UP: { icon: IconCurrencyDollar, color: "var(--warning)" },
  PAYMENT_RECEIVED: { icon: IconCurrencyDollar, color: "var(--success)" },
  EXPECTED_INCOME: { icon: IconCurrencyDollar, color: "var(--success)" },
  JOB_DEADLINE: { icon: IconChecklist, color: "var(--warning)" },
  JOB_STATUS_CHANGE: { icon: IconChecklist, color: "var(--brand-indigo)" },
  ATTENDANCE_ALERT: { icon: IconFingerprint, color: "var(--brand-indigo)" },
  ATTENDANCE_RECORDED: { icon: IconFingerprint, color: "var(--brand-indigo)" },
  ATTENDANCE_FLAG: { icon: IconFingerprint, color: "var(--warning)" },
  SECURITY_ALERT: { icon: IconLock, color: "var(--error)" },
  BACKUP_RESTORE: { icon: IconDatabase, color: "var(--brand-violet)" },
  SYSTEM_WARNING: { icon: IconAlertTriangle, color: "var(--error)" },
  DEFAULT: { icon: IconBell, color: "var(--brand-indigo)" },
};

function formatTimeAgo(dateString) {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default function NotificationCard({
  notification,
  onMarkRead,
  onClick,
  compact,
}) {
  const { user } = useAuth();
  const config = typeConfig[notification.type] || typeConfig.DEFAULT;
  const IconComponent = config.icon;

  return (
    <div
      className={`notification-card ${!notification.isRead ? "unread" : ""} ${compact ? "compact" : ""}`}
      onClick={() => {
        if (!notification.isRead && onMarkRead) {
          onMarkRead(notification.id);
        }
        if (onClick) onClick(notification);
      }}
    >
      <div
        className="notification-card__icon"
        style={{ backgroundColor: config.color + "18", color: config.color }}
      >
        <IconComponent size={compact ? 16 : 20} />
      </div>

      <div className="notification-card__body">
        <div className="notification-card__header">
          <span className="notification-card__title">{notification.title}</span>
          <div className="notification-card__meta-actions">
            <Tooltip content="Speak again" position="top">
              <button
                type="button"
                className="notification-card__speak-btn"
                aria-label="Speak notification again"
                onClick={(e) => {
                  e.stopPropagation();
                  replaySpeech(notification, user?.id);
                }}
              >
                <IconVolume size={14} />
              </button>
            </Tooltip>
            <span className="notification-card__time">
              {formatTimeAgo(notification.createdAt)}
            </span>
          </div>
        </div>
        <p className="notification-card__message">{notification.message}</p>
        {notification.module && notification.record_id && (
          <span className="notification-card__action">
            View details
            <IconArrowRight size={14} />
          </span>
        )}
      </div>

      {!notification.isRead && <span className="notification-card__dot" />}
    </div>
  );
}
