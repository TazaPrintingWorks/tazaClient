import { IconInbox } from "@tabler/icons-react";
import "./EmptyState.css";

export default function EmptyState({
  icon: Icon = IconInbox,
  title = "No records found",
  description = "Try adjusting your filters or create a new record.",
  actionLabel,
  onAction,
  secondaryAction,
}) {
  return (
    <div className="ita-empty-state" role="status">
      <div className="ita-empty-state__icon" aria-hidden="true">
        <Icon size={24} stroke={1.8} />
      </div>
      <h4 className="ita-empty-state__title">{title}</h4>
      {description && <p className="ita-empty-state__desc">{description}</p>}
      {(actionLabel || secondaryAction) && (
        <div className="ita-empty-state__actions">
          {actionLabel && onAction && (
            <button type="button" className="idme-modal-btn-primary" onClick={onAction}>
              {actionLabel}
            </button>
          )}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
