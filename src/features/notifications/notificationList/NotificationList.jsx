import { useEffect, useState, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  selectNotifications,
  selectNotificationsLoading,
  markAsRead,
  fetchNotificationsAsync,
  fetchUnreadCountAsync,
} from "../../../stateManagement/slices/notification/notificationSlice";
import NotificationCard from "../notificationCard/NotificationCard";
import {
  IconBell,
  IconFilter,
  IconChevronLeft,
  IconChevronRight,
  IconVolume,
  IconPlayerPlay,
} from "@tabler/icons-react";
import useAuth from "../../../hooks/useAuth";
import { useToast } from "../../../hooks/useToast";
import notificationService from "../../../services/notificationService";
import {
  getAvailableVoices,
  loadAudioPrefs,
  mergeAudioPrefs,
  PREFS_CHANGED_EVENT,
  previewSoundAndNarration,
  saveAudioPrefs,
} from "../../../services/notificationAudioService";

import "./NotificationList.css";
import Loader from "../../../component/Loader/Loader";
import useInitialPageLoader from "../../../hooks/useInitialPageLoader";

const ITEMS_PER_PAGE = 8;

const typeFilters = [
  { label: "All", value: "all" },
  { label: "Stock", value: "stock" },
  { label: "Payment", value: "payment" },
  { label: "Job", value: "job" },
  { label: "Attendance", value: "attendance" },
  { label: "Security", value: "security" },
  { label: "System", value: "system" },
];

const channelModules = {
  stock: new Set(["STOCK"]),
  payment: new Set(["PAYMENT"]),
  job: new Set(["JOB"]),
  attendance: new Set(["ATTENDANCE"]),
  security: new Set(["AUTH", "SECURITY"]),
  system: new Set(["SYSTEM", "BACKUP", "AUDIT"]),
};

const CATEGORY_TOGGLES = [
  { key: "jobs", label: "Jobs" },
  { key: "payments", label: "Payments & Finance" },
  { key: "stock", label: "Stock & Inventory" },
  { key: "attendance", label: "Attendance & Biometric" },
  { key: "system", label: "System & Errors" },
];

export default function NotificationList() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const notifications = useSelector(selectNotifications);
  const loading = useSelector(selectNotificationsLoading);
  const pagePreloading = useInitialPageLoader();

  const [audioPrefs, setAudioPrefs] = useState(() => loadAudioPrefs(user?.id));
  const [voices, setVoices] = useState(() => getAvailableVoices());
  const [savingAudio, setSavingAudio] = useState(false);

  useEffect(() => {
    dispatch(fetchNotificationsAsync());
    dispatch(fetchUnreadCountAsync());
  }, [dispatch]);

  useEffect(() => {
    let mounted = true;
    const syncLocal = () => setAudioPrefs(loadAudioPrefs(user?.id));
    Promise.resolve().then(syncLocal);
    window.addEventListener(PREFS_CHANGED_EVENT, syncLocal);
    notificationService
      .getPreferences()
      .then((res) => {
        if (mounted && res?.audio_settings) {
          const merged = saveAudioPrefs(user?.id, mergeAudioPrefs(res.audio_settings));
          setAudioPrefs(merged);
        }
      })
      .catch(() => {});

    const refreshVoices = () => setVoices(getAvailableVoices());
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoices);
    }
    return () => {
      mounted = false;
      window.removeEventListener(PREFS_CHANGED_EVENT, syncLocal);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener?.("voiceschanged", refreshVoices);
      }
    };
  }, [user?.id]);

  const updateAudioPref = async (patch) => {
    const next = saveAudioPrefs(user?.id, {
      ...audioPrefs,
      ...patch,
      categories: {
        ...audioPrefs.categories,
        ...(patch.categories || {}),
      },
    });
    setAudioPrefs(next);
    setSavingAudio(true);
    try {
      await notificationService.saveAudioPreferences(next);
    } catch {
      // Local preference still persists even if offline.
    } finally {
      setSavingAudio(false);
    }
  };

  const [activeFilter, setActiveFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedNotification, setSelectedNotification] = useState(null);

  const filteredNotifications = useMemo(() => {
    if (activeFilter === "all") return notifications;
    const modules = channelModules[activeFilter];
    if (modules) return notifications.filter((n) => modules.has(String(n.module || "").toUpperCase()));
    return notifications;
  }, [notifications, activeFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredNotifications.length / ITEMS_PER_PAGE));
  const paginatedNotifications = filteredNotifications.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  function handlePageChange(page) {
    setCurrentPage(page);
    setSelectedNotification(null);
  }

  const moduleRouteMap = {
    STOCK: "/inventory",
    JOB: "/jobs",
    PAYMENT: "/payment-pricing",
    ATTENDANCE: "/attendance",
    AUTH: "/users",
    BACKUP: "/settings",
    AUDIT: "/reports",
    SYSTEM: "/settings",
  };

  function handleNotificationClick(notification) {
    if (!notification.isRead) {
      dispatch(markAsRead(notification.id));
    }

    const route = moduleRouteMap[notification.module];
    if (route && ["STOCK", "PAYMENT", "JOB", "ATTENDANCE"].includes(notification.module)) {
      navigate(route);
    } else {
      setSelectedNotification(
        selectedNotification?.id === notification.id ? null : notification,
      );
    }
  }

  function handleBack() {
    setSelectedNotification(null);
  }

  if (selectedNotification) {
    return (
      <div className="notification-detail page-loader-host">
        <button className="notification-detail__back" onClick={handleBack}>
          <IconChevronLeft size={20} />
          Back to notifications
        </button>

        <div className="notification-detail__card">
          <NotificationCard
            notification={selectedNotification}
            compact={false}
          />
          <div className="notification-detail__content">
            <p className="notification-detail__full-message">
              {selectedNotification.message}
            </p>
            {selectedNotification.reason && (
              <div className="notification-detail__reason">
                <strong>Reason:</strong> {selectedNotification.reason}
              </div>
            )}
            <div className="notification-detail__meta">
              <span>
                {new Date(selectedNotification.createdAt).toLocaleString(
                  "en-US",
                  {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  },
                )}
              </span>
              {selectedNotification.senderName && (
                <span>By: {selectedNotification.senderName}</span>
              )}
              <span className="notification-detail__type-badge">
                {selectedNotification.type
                  .replace(/_/g, " ")
                  .toLowerCase()
                  .replace(/\b\w/g, (c) => c.toUpperCase())}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="notification-list-page page-loader-host">
      {(pagePreloading || loading) && <Loader />}
      <div className="notification-list-page__header">
        <div>
          <h1 className="notification-list-page__title">Notifications &amp; Audio Preferences</h1>
          <p className="notification-list-page__subtitle">
            Manage real-time alerts, chime volume, and voice narration
          </p>
        </div>
      </div>

      <section className="notif-audio-prefs-card" aria-label="Notification audio and narration preferences">
        <div className="notif-audio-prefs-head">
          <div className="notif-audio-prefs-title-wrap">
            <IconVolume size={20} />
            <div>
              <h3>Sound &amp; Voice Narration</h3>
              <p>Customize chimes and spoken alerts for incoming notifications{savingAudio ? " · Saving..." : ""}</p>
            </div>
          </div>
          <button
            type="button"
            className="idme-modal-btn-primary notif-audio-test-btn"
            onClick={() => {
              previewSoundAndNarration(audioPrefs);
              showToast("info", "Previewing sound chime and narration.");
            }}
          >
            <IconPlayerPlay size={16} />
            Test Sound &amp; Narration
          </button>
        </div>

        <div className="notif-audio-prefs-grid">
          <div className="notif-audio-control-group">
            <label className="notif-audio-switch">
              <input
                type="checkbox"
                checked={audioPrefs.soundEnabled}
                onChange={(e) => updateAudioPref({ soundEnabled: e.target.checked })}
              />
              <span>Master Sound Chimes</span>
            </label>
            <label className="notif-audio-slider-label">
              <span>Volume: {Math.round((audioPrefs.volume ?? 0.65) * 100)}%</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                disabled={!audioPrefs.soundEnabled}
                value={audioPrefs.volume ?? 0.65}
                onChange={(e) => updateAudioPref({ volume: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="notif-audio-control-group">
            <label className="notif-audio-switch">
              <input
                type="checkbox"
                checked={audioPrefs.narrationEnabled}
                onChange={(e) => updateAudioPref({ narrationEnabled: e.target.checked })}
              />
              <span>Master Voice Narration</span>
            </label>
            <label className="notif-audio-slider-label">
              <span>Speech Rate: {Number(audioPrefs.rate ?? 1).toFixed(2)}x</span>
              <input
                type="range"
                min="0.7"
                max="1.4"
                step="0.05"
                disabled={!audioPrefs.narrationEnabled}
                value={audioPrefs.rate ?? 1}
                onChange={(e) => updateAudioPref({ rate: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="notif-audio-control-group">
            <label className="notif-audio-select-label">
              <span>Speech Voice</span>
              <select
                className="idme-modal-select"
                disabled={!audioPrefs.narrationEnabled}
                value={audioPrefs.voiceURI || ""}
                onChange={(e) => updateAudioPref({ voiceURI: e.target.value })}
              >
                <option value="">System Default Voice</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>
            <label className="notif-audio-switch">
              <input
                type="checkbox"
                checked={Boolean(audioPrefs.attendanceIndividualChime)}
                onChange={(e) => updateAudioPref({ attendanceIndividualChime: e.target.checked })}
              />
              <span>Speak Individual Employee Check-Ins / Check-Outs</span>
            </label>
          </div>
        </div>

        <div className="notif-audio-categories">
          <span className="notif-audio-categories-label">Alert Categories:</span>
          <div className="notif-audio-category-pills">
            {CATEGORY_TOGGLES.map((cat) => (
              <label key={cat.key} className="notif-audio-cat-chip">
                <input
                  type="checkbox"
                  checked={audioPrefs.categories?.[cat.key] !== false}
                  onChange={(e) =>
                    updateAudioPref({ categories: { [cat.key]: e.target.checked } })
                  }
                />
                <span>{cat.label}</span>
              </label>
            ))}
          </div>
        </div>
      </section>

      <div className="notification-list-page__filters">
        <IconFilter size={16} />
        {typeFilters.map((f) => (
          <button
            key={f.value}
            className={`notification-list-page__filter-btn ${activeFilter === f.value ? "active" : ""}`}
            onClick={() => {
              setActiveFilter(f.value);
              setCurrentPage(1);
            }}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="notification-list-page__content">
        {loading ? (
          <div className="notification-list-page__empty">
            <p>Loading notifications...</p>
          </div>
        ) : paginatedNotifications.length === 0 ? (
          <div className="notification-list-page__empty">
            <IconBell size={48} />
            <h3>No notifications found</h3>
            <p>Try changing the filter or check back later.</p>
          </div>
        ) : (
          <>
            <div className="notification-list-page__count">
              Showing{" "}
              <strong>
                {(currentPage - 1) * ITEMS_PER_PAGE + 1}–
                {Math.min(
                  currentPage * ITEMS_PER_PAGE,
                  filteredNotifications.length,
                )}
              </strong>{" "}
              of <strong>{filteredNotifications.length}</strong> notifications
            </div>

            <div className="notification-list-page__list">
              {paginatedNotifications.map((n) => (
                <NotificationCard
                  key={n.id}
                  notification={n}
                  onMarkRead={(id) => dispatch(markAsRead(id))}
                  onClick={handleNotificationClick}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="notification-list-page__pagination">
                <button
                  className="notification-list-page__page-btn"
                  disabled={currentPage === 1}
                  onClick={() => handlePageChange(currentPage - 1)}
                >
                  <IconChevronLeft size={18} />
                  Previous
                </button>

                <div className="notification-list-page__page-numbers">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                    (page) => (
                      <button
                        key={page}
                        className={`notification-list-page__page-num ${currentPage === page ? "active" : ""}`}
                        onClick={() => handlePageChange(page)}
                      >
                        {page}
                      </button>
                    ),
                  )}
                </div>

                <button
                  className="notification-list-page__page-btn"
                  disabled={currentPage === totalPages}
                  onClick={() => handlePageChange(currentPage + 1)}
                >
                  Next
                  <IconChevronRight size={18} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
