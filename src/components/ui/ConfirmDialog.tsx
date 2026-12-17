import { useEffect, type ReactNode } from "react";
import { AlertTriangle, X } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: "danger" | "primary";
  busy?: boolean;
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Explicit confirmation dialog for irreversible or high-impact workflow actions. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  busy = false,
  children,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="ui-drawer-backdrop ui-confirm-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <section className="ui-confirm-card" role="alertdialog" aria-modal="true" aria-label={title}>
        <header className="ui-drawer-header">
          <div className="ui-confirm-title">
            <AlertTriangle size={18} aria-hidden="true" />
            <h3>{title}</h3>
          </div>
          <button
            type="button"
            className="secondary-button ui-drawer-close"
            onClick={onCancel}
            disabled={busy}
            aria-label={cancelLabel}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <p className="ui-confirm-description">{description}</p>
        {children && <div className="ui-confirm-extra">{children}</div>}
        <div className="ui-confirm-actions">
          <button type="button" className="secondary-button" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={tone === "danger" ? "secondary-button workflow-danger-button" : "primary-button"}
            onClick={onConfirm}
            disabled={busy}
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
