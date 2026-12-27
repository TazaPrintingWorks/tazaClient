import { useNavigate } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import { useSelector } from "react-redux";
import AnimatedIconButton from "../component/animatedIconButton/AnimatedIconButton ";
import {
  IconBell,
  IconChevronDown,
  IconDatabaseExport,
  IconHistory,
  IconLogout,
  IconMenu2,
  IconMicrophone,
  IconMicrophoneOff,
  IconShield,
  IconUser,
  IconUserCircle,
  IconVolume,
  IconVolumeOff,
  IconWorld,
} from "@tabler/icons-react";
import useAuth from "../hooks/useAuth";
import useTranslation from "../hooks/useTranslation";
import {
  LANGUAGE_OPTIONS,
  readAppearance,
  saveAppearance,
} from "../utils/appearancePreferences";
import { selectUnreadCount } from "../stateManagement/slices/notification/notificationSlice";
import NotificationPopover from "../features/notifications/NotificationPopover/NotificationPopover";
import useNotificationSocket from "../hooks/useNotificationSocket";
import notificationService from "../services/notificationService";
import {
  loadAudioPrefs,
  PREFS_CHANGED_EVENT,
  saveAudioPrefs,
  unlockNotificationAudio,
} from "../services/notificationAudioService";
import "../features/notifications/LiveNotificationToast.css";

const PROFILE_MENU_ITEMS = [
  {
    key: "profile",
    label: "My Profile",
    path: "/settings/profile",
    icon: IconUserCircle,
    roles: ["admin", "assistant", "store_keeper", "finance", "first_manager", "second_manager", "designer", "operator", "print_operator", "garment_operator"],
  },
  {
    key: "notifications",
    label: "Notifications",
    path: "/settings/notifications",
    icon: IconBell,
    roles: ["admin", "assistant", "store_keeper", "finance", "first_manager", "second_manager", "designer", "operator", "print_operator", "garment_operator"],
  },
  {
    key: "permissions",
    label: "Permissions",
    path: "/settings/permissions",
    icon: IconShield,
    roles: ["admin"],
  },
  {
    key: "auditLogs",
    label: "Audit Logs",
    path: "/settings/audit-logs",
    icon: IconHistory,
    roles: ["admin"],
  },
  {
    key: "backup",
    label: "Backup & Restore",
    path: "/settings/backup",
    icon: IconDatabaseExport,
    roles: ["admin"],
  },
];

export default function Header({ toggleSidebar }) {
  const navigate = useNavigate();
  const { user, role, logout } = useAuth();
  const { lang, t } = useTranslation();

  const [imageError, setImageError] = useState(false);
  const [audioPrefs, setAudioPrefs] = useState(() => loadAudioPrefs(user?.id));

  useEffect(() => {
    Promise.resolve().then(() => setImageError(false));
  }, [user?.profile_picture]);

  const unreadCount = useSelector(selectUnreadCount) ?? 0;

  // Team Note: Keep the notification stream connected while the user is logged in,
  // not only while the bell popover is open.
  const liveNotice = useNotificationSocket(Boolean(user));

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const notifBtnRef = useRef(null);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    const syncPrefs = () => setAudioPrefs(loadAudioPrefs(user?.id));
    Promise.resolve().then(syncPrefs);
    window.addEventListener(PREFS_CHANGED_EVENT, syncPrefs);
    return () => window.removeEventListener(PREFS_CHANGED_EVENT, syncPrefs);
  }, [user?.id]);

  useEffect(() => {
    if (!showProfileMenu) return undefined;
    const handleOutside = (e) => {
      if (!profileMenuRef.current?.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setShowProfileMenu(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [showProfileMenu]);

  const togglePrefKey = (key) => {
    unlockNotificationAudio();
    const next = saveAudioPrefs(user?.id, {
      ...audioPrefs,
      [key]: !audioPrefs[key],
    });
    setAudioPrefs(next);
    notificationService.saveAudioPreferences(next).catch(() => {});
  };

  const normalizedRole = String(role || user?.role || "").toLowerCase();
  const visibleProfileItems = PROFILE_MENU_ITEMS.filter((item) =>
    item.roles.includes(normalizedRole),
  );

  const handleProfileNavigate = (path) => {
    setShowProfileMenu(false);
    navigate(path);
  };

  const handleLogout = () => {
    setShowProfileMenu(false);
    logout();
  };

  return (
    <header className="header-section">
      {liveNotice && (
        <div className="ita-live-notice" role="status" aria-live="polite">
          <IconBell size={17} aria-hidden="true" />
          <div>
            <strong>{liveNotice.title || "New notification"}</strong>
            <span>{liveNotice.message}</span>
          </div>
        </div>
      )}
      <div className="header-left">
        <AnimatedIconButton onClick={toggleSidebar}>
          <IconMenu2 size={23} />
        </AnimatedIconButton>
      </div>
      <div className="header-right">
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            height: 36,
            padding: "0 8px",
            border: "1px solid var(--border, #e4e4e7)",
            borderRadius: 10,
            background: "var(--surface-card, #ffffff)",
            color: "var(--text-primary, #111111)",
          }}
          title={t("Language")}
        >
          <IconWorld size={16} />
          <select
            aria-label={t("Language")}
            value={lang}
            onChange={(e) => {
              const current = readAppearance(user?.id);
              saveAppearance({ ...current, language: e.target.value }, user?.id);
            }}
            style={{
              border: "none",
              background: "transparent",
              color: "inherit",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              outline: "none",
            }}
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} style={{ color: "#111111", background: "#ffffff" }}>
                {opt.short}
              </option>
            ))}
          </select>
        </div>

        <AnimatedIconButton
          tooltip={audioPrefs.soundEnabled ? "Mute notification sound" : "Unmute notification sound"}
          tooltipPosition="bottom"
          onClick={() => togglePrefKey("soundEnabled")}
          aria-label={audioPrefs.soundEnabled ? "Mute notification sound" : "Unmute notification sound"}
        >
          {audioPrefs.soundEnabled ? <IconVolume size={20} /> : <IconVolumeOff size={20} style={{ opacity: 0.65 }} />}
        </AnimatedIconButton>

        <AnimatedIconButton
          tooltip={audioPrefs.narrationEnabled ? "Disable voice narration" : "Enable voice narration"}
          tooltipPosition="bottom"
          onClick={() => togglePrefKey("narrationEnabled")}
          aria-label={audioPrefs.narrationEnabled ? "Disable voice narration" : "Enable voice narration"}
        >
          {audioPrefs.narrationEnabled ? <IconMicrophone size={20} /> : <IconMicrophoneOff size={20} style={{ opacity: 0.65 }} />}
        </AnimatedIconButton>

        <div style={{ position: "relative" }}>
          <AnimatedIconButton
            tooltip="Notifications"
            tooltipPosition="bottom"
            ref={notifBtnRef}
            onClick={() => {
              setShowProfileMenu(false);
              setShowNotifications((prev) => !prev);
            }}
          >
            <IconBell size={23} />
            {unreadCount > 0 && (
              <span className="notification-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </AnimatedIconButton>
          {showNotifications && (
            <NotificationPopover onClose={() => setShowNotifications(false)} />
          )}
        </div>

        <div className="user-profile-wrap" ref={profileMenuRef}>
          <button
            type="button"
            className={`user-profile${showProfileMenu ? " is-open" : ""}`}
            aria-label="Open account menu"
            aria-haspopup="menu"
            aria-expanded={showProfileMenu}
            onClick={() => {
              setShowNotifications(false);
              setShowProfileMenu((prev) => !prev);
            }}
          >
            <div className="avatar">
              {user?.profile_picture && !imageError ? (
                <img
                  src={user.profile_picture}
                  alt="User profile"
                  onError={() => setImageError(true)}
                />
              ) : (
                <IconUser size={19} stroke={2} />
              )}
            </div>

            <IconChevronDown size={15} className="user-profile-chevron" />
          </button>

          {showProfileMenu && (
            <div className="user-profile-dropdown" role="menu" aria-label="Account menu">
              <div className="user-profile-dropdown__header">
                <strong className="user-profile-dropdown__name">{user?.name || "Account"}</strong>
                {user?.email && (
                  <span className="user-profile-dropdown__email">{user.email}</span>
                )}
                <span className="user-profile-dropdown__role">
                  {user?.role?.toUpperCase() || "-"}
                </span>
              </div>
              <div className="user-profile-dropdown__list">
                {visibleProfileItems.map((item) => {
                  const IconComponent = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitem"
                      className="user-profile-dropdown__item"
                      onClick={() => handleProfileNavigate(item.path)}
                    >
                      <IconComponent size={17} stroke={1.8} />
                      <span>{t(item.label)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="user-profile-dropdown__divider" />
              <button
                type="button"
                role="menuitem"
                className="user-profile-dropdown__item user-profile-dropdown__item--danger"
                onClick={handleLogout}
              >
                <IconLogout size={17} stroke={1.8} />
                <span>{t("Logout")}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
