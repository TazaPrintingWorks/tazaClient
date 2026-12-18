import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { translate, type Language } from "../../lib/translations";

export type ToastTone = "success" | "error";

export interface ToastItem {
  id: string;
  tone: ToastTone;
  title?: string;
  message: string;
  durationMs: number;
  createdAt: number;
}

const MIN_TOAST_DURATION_MS = 10_000;
const DEFAULT_TOAST_DURATION_MS = 11_000;

let toastList: ToastItem[] = [];
const listeners = new Set<(items: ToastItem[]) => void>();
const timers = new Map<string, number>();

function emit() {
  const snapshot = [...toastList];
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function dismissToast(id: string) {
  const timer = timers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timers.delete(id);
  }
  toastList = toastList.filter((item) => item.id !== id);
  emit();
}

export function pushToast(options: {
  tone: ToastTone;
  message: string;
  title?: string;
  durationMs?: number;
}): string {
  const durationMs = Math.max(MIN_TOAST_DURATION_MS, options.durationMs ?? DEFAULT_TOAST_DURATION_MS);
  const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const item: ToastItem = {
    id,
    tone: options.tone,
    title: options.title,
    message: options.message,
    durationMs,
    createdAt: Date.now(),
  };
  toastList = [...toastList.slice(-3), item];
  emit();

  const timer = window.setTimeout(() => {
    dismissToast(id);
  }, durationMs);
  timers.set(id, timer);
  return id;
}

export function showSuccessToast(message: string, title?: string) {
  return pushToast({ tone: "success", message, title, durationMs: DEFAULT_TOAST_DURATION_MS });
}

export function showErrorToast(message: string, title?: string) {
  return pushToast({ tone: "error", message, title, durationMs: DEFAULT_TOAST_DURATION_MS });
}

/** Global toast container displaying success and failure notices for at least 10 seconds. */
export function ToastViewport({ language }: { language: Language }) {
  const [items, setItems] = useState<ToastItem[]>(() => [...toastList]);

  useEffect(() => {
    const listener = (next: ToastItem[]) => setItems(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="toast-viewport" aria-live="polite" aria-atomic="false">
      {items.map((item) => {
        const defaultTitle = translate(
          language,
          item.tone === "success" ? "toastSuccessTitle" : "toastErrorTitle",
        );
        return (
          <section
            key={item.id}
            className={`toast-box toast-${item.tone}`}
            role={item.tone === "error" ? "alert" : "status"}
          >
            <span className="toast-icon" aria-hidden="true">
              {item.tone === "success" ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            </span>
            <div className="toast-copy">
              <strong>{item.title ?? defaultTitle}</strong>
              <p>{item.message}</p>
            </div>
            <button
              type="button"
              className="toast-close"
              aria-label={translate(language, "closeDialog")}
              onClick={() => dismissToast(item.id)}
            >
              <X size={16} aria-hidden="true" />
            </button>
            <span
              className="toast-progress"
              style={{ animationDuration: `${item.durationMs}ms` }}
              aria-hidden="true"
            />
          </section>
        );
      })}
    </div>
  );
}
