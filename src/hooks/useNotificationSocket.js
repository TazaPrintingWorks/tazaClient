import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import useAuth from "./useAuth";
import { getAccessToken } from "../utils/localStorage/getAccessToken";
import notificationService from "../services/notificationService";
import {
  initAudioGestureUnlock,
  notifyWithAudio,
  saveAudioPrefs,
  mergeAudioPrefs,
} from "../services/notificationAudioService";
import {
  addIncomingNotification,
  fetchNotificationsAsync,
  fetchUnreadCountAsync,
  selectPendingStockAlerts,
} from "../stateManagement/slices/notification/notificationSlice";


function getWebSocketUrl() {
  const configured = String(import.meta.env.VITE_API_BASE_URL || "").trim();

  try {
    const apiUrl = new URL(configured || window.location.origin, window.location.origin);
    apiUrl.protocol = apiUrl.protocol === "https:" ? "wss:" : "ws:";
    apiUrl.pathname = "/api/v1/notifications/ws";
    apiUrl.search = "";
    apiUrl.hash = "";
    return apiUrl.toString();
  } catch {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
        ? `${window.location.hostname}:5000`
        : window.location.host;
    return `${protocol}//${host}/api/v1/notifications/ws`;
  }
}

export default function useNotificationSocket(enabled = true) {
  const dispatch = useDispatch();
  const [liveNotice, setLiveNotice] = useState(null);
  const { user } = useAuth();
  const pendingStockAlerts = useSelector(selectPendingStockAlerts);

  useEffect(() => {
    if (!enabled || String(user?.role).toLowerCase() !== "admin") return undefined;
    const check = () => {
      dispatch(fetchNotificationsAsync());
      dispatch(fetchUnreadCountAsync());
    };
    const timer = window.setInterval(check, 60000);
    return () => window.clearInterval(timer);
  }, [dispatch, enabled, user?.role]);

  const pendingStockAlertIds = pendingStockAlerts.map((alert) => alert.id).join(",");
  useEffect(() => {
    if (!enabled || String(user?.role).toLowerCase() !== "admin" || !pendingStockAlerts.length) return undefined;
    const remind = () => {
      if (document.visibilityState !== "visible") return;
      const alert = pendingStockAlerts[0];
      notifyWithAudio(
        { ...alert, title: `${alert.title} — Action required` },
        { userId: user?.id, role: user?.role },
      );
      setLiveNotice({ ...alert, title: `${alert.title} — Action required` });
    };
    const timer = window.setInterval(remind, 90000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, user?.id, user?.role, pendingStockAlertIds]);

  useEffect(() => {
    if (!enabled || !user?.id) return undefined;
    let mounted = true;
    notificationService
      .getPreferences()
      .then((res) => {
        if (mounted && res?.audio_settings) {
          saveAudioPrefs(user.id, mergeAudioPrefs(res.audio_settings));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [enabled, user?.id]);

  useEffect(() => {
    if (!enabled) return undefined;
    // The bell badge and role-targeted inbox must be ready before opening the popover.
    // Historical fetch must NOT trigger chimes/narration.
    dispatch(fetchNotificationsAsync());
    dispatch(fetchUnreadCountAsync());
    initAudioGestureUnlock();

    let socket = null;
    let retryTimer = null;
    let noticeTimer = null;
    let stopped = false;

    const connect = () => {
      if (stopped) return;

      const token = getAccessToken();

      if (!token) {
        retryTimer = window.setTimeout(connect, 3000);
        return;
      }

      const wsUrl = `${getWebSocketUrl()}?token=${encodeURIComponent(token)}`;

      try {
        socket = new WebSocket(wsUrl);

        socket.onopen = () => {
          // Connection established.
        };

        socket.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data);

            if (payload?.type === "notification" && payload.notification) {
              dispatch(addIncomingNotification(payload.notification));
              notifyWithAudio(payload.notification, { userId: user?.id, role: user?.role });
              setLiveNotice(payload.notification);
              if (noticeTimer) window.clearTimeout(noticeTimer);
              noticeTimer = window.setTimeout(() => setLiveNotice(null), 5500);

              if (
                typeof window !== "undefined" &&
                "Notification" in window &&
                Notification.permission === "granted"
              ) {
                const notification = payload.notification;

                new Notification(notification.title || "Taza Printing Works", {
                  body: notification.message || "You have a new notification",
                });
              }
            }
          } catch {
            // Ignore malformed websocket messages.
          }
        };

        socket.onerror = () => {
          try {
            socket?.close();
          } catch {
            // Ignore socket close errors.
          }
        };

        socket.onclose = () => {
          if (stopped) return;

          retryTimer = window.setTimeout(connect, 3000);
        };
      } catch {
        retryTimer = window.setTimeout(connect, 3000);
      }
    };

    connect();

    return () => {
      stopped = true;

      if (noticeTimer) {
        window.clearTimeout(noticeTimer);
        noticeTimer = null;
      }
      if (retryTimer) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }

      try {
        socket?.close();
      } catch {
        // Ignore socket close errors.
      }

      socket = null;
    };
  }, [dispatch, enabled, user?.id, user?.role]);
  return liveNotice;
}
