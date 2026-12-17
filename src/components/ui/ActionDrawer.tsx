import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

interface ActionDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

/** Slide-over drawer / centered dialog for focused create, edit, and approval forms. */
export function ActionDrawer({
  open,
  title,
  subtitle,
  closeLabel,
  onClose,
  children,
}: ActionDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ui-drawer-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="ui-drawer-panel" role="dialog" aria-modal="true" aria-label={title}>
        <header className="ui-drawer-header">
          <div>
            <h3>{title}</h3>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="secondary-button ui-drawer-close"
            onClick={onClose}
            aria-label={closeLabel}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="ui-drawer-body">{children}</div>
      </section>
    </div>
  );
}
