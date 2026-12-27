import { IconAlertTriangle, IconX } from "@tabler/icons-react";
import "./ConfirmModal.css";


export default function ConfirmModal({
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <div className="cm-overlay" onClick={onCancel}>
      <div className="cm-container" onClick={(e) => e.stopPropagation()}>
        <button className="cm-x" type="button" onClick={onCancel} aria-label="Close">
          <IconX size={16} />
        </button>
        <div className={`cm-icon-wrap${danger ? " cm-icon-wrap--danger" : ""}`}>
          <IconAlertTriangle size={28} stroke={1.8} />
        </div>
        <h3 className="cm-title">{title}</h3>
        <div className="cm-desc">{description}</div>
        <div className="cm-actions">
          <button className="cm-btn-cancel" type="button" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            className={danger ? "cm-btn-danger" : "cm-btn-primary"}
            type="button"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? <span className="cm-spinner" /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
