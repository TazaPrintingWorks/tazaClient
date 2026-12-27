/**
 * Toast.jsx
 * Components only — Toast card + ToastContainer.
 */

/**
 * ─────────────────────────────────────────────────────────────
 *  USAGE GUIDE  —  Toast notification system
 *
 *  File structure (Fast Refresh compliant):
 *    toastUtils.js  — normalizeMessage() pure helper
 *    useToast.js    — useToast() React hook
 *    Toast.jsx      — Toast + ToastContainer components
 *    Toast.css      — styles
 * ─────────────────────────────────────────────────────────────
 *
 *  PATTERN (recommended — use in any page):
 *
 *    import { useToast }        from "./useToast";
 *    import { ToastContainer }  from "./Toast";
 *
 *    const { toasts, showToast, removeToast } = useToast();
 *
 *    // In JSX:
 *    <ToastContainer toasts={toasts} removeToast={removeToast} />
 *
 *    // Trigger anywhere:
 *    showToast("success", "Saved!");
 *    showToast("error",   err.response?.data || err.message);
 * ─────────────────────────────────────────────────────────────
 *//**
 * Toast.jsx
 * Components only — Toast card + ToastContainer.
 */

import { useCallback, useContext, useEffect, useRef, useState } from "react";

import { normalizeMessage } from "../../utils/toastUtils";
import { ToastContext } from "../../hooks/useToast";
import { getUser } from "../../utils/localStorage/getUser";
import { notifyWithAudio } from "../../services/notificationAudioService";
import "./Toast.css";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconCheck,
  IconInfoCircle,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";

/* ── Toast card ──────────────────────────────────────────── */
export function Toast({
  type = "success",
  payload,
  onClose,
  duration,
  persist = false,
  onRetry = null,
}) {
  const effectiveDuration =
    duration ?? (type === "error" ? (persist ? 0 : 9500) : 4800);
  const [progress, setProgress] = useState(100);
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const startRef = useRef(null);
  const rafRef = useRef(null);
  const timerRef = useRef(null);

  const messages = normalizeMessage(payload);
  const titleMap = {
    success: "Success",
    error: "Error",
    warning: "Warning",
    info: "Info",
  };

  // Entry animation
  useEffect(() => {
    const animationFrame = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(animationFrame);
  }, []);

  const handleClose = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    clearTimeout(timerRef.current);
    setLeaving(true);
    setTimeout(onClose, 260);
  }, [onClose]);

  // Progress countdown + auto-dismiss (disabled when effectiveDuration <= 0)
  useEffect(() => {
    if (!effectiveDuration || effectiveDuration <= 0) return undefined;
    startRef.current = performance.now();

    const tick = (now) => {
      const elapsed = now - startRef.current;
      const remaining = Math.max(0, 100 - (elapsed / effectiveDuration) * 100);
      setProgress(remaining);
      if (remaining > 0) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    timerRef.current = setTimeout(() => handleClose(), effectiveDuration);

    return () => {
      cancelAnimationFrame(rafRef.current);
      clearTimeout(timerRef.current);
    };
  }, [effectiveDuration, handleClose]);

  const cls = [
    "toast",
    `toast--${type}`,
    visible ? "toast--in" : "",
    leaving ? "toast--out" : "",
  ].join(" ");

  const renderIcon = () => {
    if (type === "success") return <IconCheck size={22} className="toast-icon-svg success" />;
    if (type === "warning") return <IconAlertTriangle size={22} className="toast-icon-svg warning" />;
    if (type === "info") return <IconInfoCircle size={22} className="toast-icon-svg info" />;
    return <IconAlertCircle size={22} className="toast-icon-svg error" />;
  };

  return (
    <div className={cls} role="alert" aria-live={type === "error" ? "assertive" : "polite"}>
      <span className="toast-strip" />

      <div className="toast-icon">{renderIcon()}</div>

      <div className="toast-body">
        <p className="toast-title">{titleMap[type] || "Notice"}</p>

        {messages.length === 1 ? (
          <p className="toast-text">{messages[0]}</p>
        ) : (
          <ul className="toast-list">
            {messages.map((m, i) => (
              <li key={i} className="toast-list-item">
                {m}
              </li>
            ))}
          </ul>
        )}

        {typeof onRetry === "function" && (
          <button
            type="button"
            className="toast-retry-btn"
            onClick={() => {
              handleClose();
              onRetry();
            }}
          >
            <IconRefresh size={14} /> Retry
          </button>
        )}
      </div>

      <button
        type="button"
        className="toast-close"
        onClick={handleClose}
        aria-label="Dismiss"
      >
        <IconX size={18} />
      </button>

      {effectiveDuration > 0 && (
        <div className="toast-progress-track">
          <div className="toast-progress-bar" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}

/* ── Toast Provider Component ────────────────────────────── */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((type, payload, options = {}) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [
      ...prev.slice(-4),
      {
        id,
        type,
        payload,
        duration: options?.duration,
        persist: Boolean(options?.persist),
        onRetry: options?.onRetry || null,
      },
    ]);
    if (type === "error" && options?.silent !== true) {
      const currentUser = getUser();
      const firstLine = normalizeMessage(payload)[0] || "An error occurred.";
      notifyWithAudio(
        { title: "Action failed", message: firstLine, severity: "ERROR" },
        { userId: currentUser?.id, role: currentUser?.role, isErrorToast: true },
      );
    }
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast }}>
      {children}
    </ToastContext.Provider>
  );
}

/* ── Container ───────────────────────────────────────────── */
export function ToastContainer() {
  const context = useContext(ToastContext);
  if (!context) return null;
  const { toasts, removeToast } = context;

  return (
    <div className="toast-container" aria-label="Notifications">
      {toasts.map((t) => (
        <Toast
          key={t.id}
          type={t.type}
          payload={t.payload}
          duration={t.duration}
          persist={t.persist}
          onRetry={t.onRetry}
          onClose={() => removeToast(t.id)}
        />
      ))}
    </div>
  );
}
