import { useState } from "react";
import { IconAlertTriangle, IconTrash, IconX } from "@tabler/icons-react";
import useModalLock from "../lockedModal/useModalLock";
import "./ConfirmDangerModal.css";

function ConfirmDangerModalContent({
  title,
  targetLabel,
  warningText,
  impactItems,
  requireAcknowledge,
  acknowledgeText,
  confirmLabel,
  loading,
  errorMessage,
  onConfirm,
  onClose,
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const { lockClassName, overlayProps, containerProps } = useModalLock(true);

  const disabled = loading || (requireAcknowledge && !acknowledged);

  return (
    <div
      className="ita-danger-overlay"
      role="presentation"
      {...overlayProps}
    >
      <div
        className={`ita-danger-modal ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ita-danger-title"
        {...containerProps}
      >
        <div className="ita-danger-header">
          <div className="ita-danger-title-wrap">
            <span className="ita-danger-icon-badge" aria-hidden="true">
              <IconAlertTriangle size={22} />
            </span>
            <div>
              <h3 id="ita-danger-title" className="ita-danger-title">
                {title}
              </h3>
              {targetLabel && (
                <p className="ita-danger-target">
                  Target: <strong>{targetLabel}</strong>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            className="ita-danger-close"
            onClick={onClose}
            disabled={loading}
            aria-label="Close"
          >
            <IconX size={18} />
          </button>
        </div>

        <div className="ita-danger-body">
          <div className="ita-danger-banner">
            <strong>High-Severity Warning:</strong> {warningText}
          </div>

          {impactItems.length > 0 && (
            <ul className="ita-danger-list">
              {impactItems.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}

          {requireAcknowledge && (
            <label className="ita-danger-ack">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) => setAcknowledged(e.target.checked)}
                disabled={loading}
              />
              <span>{acknowledgeText}</span>
            </label>
          )}

          {errorMessage && (
            <div className="ita-danger-error" role="alert">
              {errorMessage}
            </div>
          )}
        </div>

        <div className="ita-danger-footer">
          <button
            type="button"
            className="idme-modal-btn-secondary"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="button"
            className="ita-danger-confirm-btn"
            onClick={onConfirm}
            disabled={disabled}
          >
            <IconTrash size={16} />
            {loading ? "Deleting..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Reusable high-severity confirmation modal for destructive delete operations.
 */
export default function ConfirmDangerModal({
  isOpen,
  title = "Confirm Permanent Deletion",
  targetLabel = "",
  warningText = "This action is permanent and cannot be undone.",
  impactItems = [],
  requireAcknowledge = false,
  acknowledgeText = "I understand this action is permanent and may affect records.",
  confirmLabel = "Delete Permanently",
  loading = false,
  errorMessage = "",
  onConfirm,
  onClose,
}) {
  if (!isOpen) return null;
  return (
    <ConfirmDangerModalContent
      key={targetLabel || title}
      title={title}
      targetLabel={targetLabel}
      warningText={warningText}
      impactItems={impactItems}
      requireAcknowledge={requireAcknowledge}
      acknowledgeText={acknowledgeText}
      confirmLabel={confirmLabel}
      loading={loading}
      errorMessage={errorMessage}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}
