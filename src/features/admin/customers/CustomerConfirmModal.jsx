// CustomerConfirmModal.jsx
//
// TEAM NOTE (me): replaces window.confirm() for deactivate/restore — same
// md- style pattern as MachineDeleteModal so it matches the rest of the
// app instead of a browser-native alert. One modal handles both actions
// since they're the same shape (name + confirm/cancel), just different
// copy and handler passed in from Customers.jsx.
import { IconAlertTriangle, IconX } from "@tabler/icons-react";
import useModalLock from "@/component/lockedModal/useModalLock";
import "./CustomerConfirmModal.css";

export default function CustomerConfirmModal({
  target,
  onCancel,
  onConfirm,
  loading,
}) {
  const { lockClassName, overlayProps, containerProps } = useModalLock(Boolean(target), { autoFocus: false });
  if (!target) return null;

  const isDeactivate = target.action === "deactivate";

  return (
    <div className="ccm-overlay" role="presentation" {...overlayProps}>
      <div
        className={`ccm-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <button className="ccm-x" onClick={onCancel} type="button">
          <IconX size={16} />
        </button>
        <div
          className={`ccm-icon-wrap ${isDeactivate ? "ccm-icon-warn" : "ccm-icon-ok"}`}
        >
          <IconAlertTriangle size={28} stroke={1.8} />
        </div>
        <h3 className="ccm-title">
          {isDeactivate ? "Deactivate Customer" : "Restore Customer"}
        </h3>
        <p className="ccm-desc">
          {isDeactivate ? (
            <>
              Deactivate <strong>{target.customerName}</strong>? Customer jobs
              and payments will remain available.
            </>
          ) : (
            <>
              Restore <strong>{target.customerName}</strong> to active status?
            </>
          )}
        </p>
        <div className="ccm-actions">
          <button
            className="ccm-btn-cancel"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            className={isDeactivate ? "ccm-btn-danger" : "ccm-btn-primary"}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Working..." : isDeactivate ? "Deactivate" : "Restore"}
          </button>
        </div>
      </div>
    </div>
  );
}
