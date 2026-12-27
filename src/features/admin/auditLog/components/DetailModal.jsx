import {
  FiX,
  FiUser,
  FiGlobe,
  FiMonitor,
  FiClock,
  FiHash,
} from "react-icons/fi";
import useModalLock from "@/component/lockedModal/useModalLock";
import ActionBadge from "./ActionBadge";
import {
  formatDateTime,
  getActorEmail,
  getActorRole,
  getDiffKeys,
  formatCellValue,
  humanizeEntity,
} from "../utils/formatters";

export default function DetailModal({ log, onClose }) {
  const { lockClassName, overlayProps, containerProps } = useModalLock(Boolean(log), { autoFocus: false });
  if (!log) return null;

  const detail = log.new_value || {};
  const request = detail._request || null;
  const diffKeys = getDiffKeys(log.old_value, log.new_value).filter((key) => !key.startsWith("_"));
  const hasDiff = diffKeys.length > 0;
  const hasBefore = log.old_value && typeof log.old_value === "object" && Object.keys(log.old_value).length > 0;

  return (
    <div className="al-modal-overlay" role="presentation" {...overlayProps}>
      <div
        className={`al-modal ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="al-modal-title"
        {...containerProps}
      >
        <header className="al-modal__header">
          <div>
            <ActionBadge action={log.action} />
            <h2 id="al-modal-title" className="al-modal__title">
              {log.entity_display || humanizeEntity(log.entity_type)}
              {log.entity_id && log.entity_id !== "None" && (
                <span className="al-modal__title-id"> · {log.entity_id}</span>
              )}
            </h2>
          </div>
          <button
            type="button"
            className="al-icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <FiX />
          </button>
        </header>

        <div className="al-modal__body">
          <section className="al-modal__overview">
            <OverviewItem
              icon={<FiClock />}
              label="Timestamp"
              value={formatDateTime(log.created_at)}
            />
            <OverviewItem
              icon={<FiUser />}
              label="Actor"
              value={getActorEmail(log) || "System"}
              hint={getActorRole(log)}
            />
            <OverviewItem
              icon={<FiGlobe />}
              label="IP address"
              value={log.ip_address || "—"}
            />
            <OverviewItem
              icon={<FiHash />}
              label="Log ID"
              value={log.id}
              mono
            />
            <OverviewItem
              icon={<FiMonitor />}
              label="User agent"
              value={log.user_agent || "—"}
              span
            />
          </section>

          {request && (
            <section className="al-request-summary" aria-label="Request details">
              <h3 className="al-modal__section-title">How this action happened</h3>
              <div className="al-request-grid">
                <div><span>Method</span><strong>{request.method || "—"}</strong></div>
                <div><span>Result</span><strong>{detail._result || "—"} (HTTP {request.status ?? "—"})</strong></div>
                <div><span>Duration</span><strong>{request.duration_ms ?? "—"} ms</strong></div>
                <div className="al-request-path"><span>API endpoint</span><code>{request.path || "—"}</code></div>
              </div>
            </section>
          )}
          <section className="al-modal__changes">
            <h3 className="al-modal__section-title">Recorded business values</h3>
            {hasDiff ? (
              <div className="al-diff-table-wrap">
                <table className="al-diff-table">
                  <thead>
                    <tr>
                      <th>Field</th>
                      {hasBefore && <th>Before</th>}
                      <th>{hasBefore ? "After" : "Submitted value"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffKeys.map((key) => {
                      const before = log.old_value
                        ? log.old_value[key]
                        : undefined;
                      const after = log.new_value
                        ? log.new_value[key]
                        : undefined;
                      const changed =
                        JSON.stringify(before) !== JSON.stringify(after);
                      return (
                        <tr
                          key={key}
                          className={changed ? "al-diff-row--changed" : ""}
                        >
                          <td className="al-diff-field">{key}</td>
                          {hasBefore && <td className="al-diff-before">{formatCellValue(before)}</td>}
                          <td className="al-diff-after">
                            {formatCellValue(after)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="al-modal__no-changes">
                No business field values were recorded for this event. Exact before/after snapshots require an entity-specific transaction audit.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function OverviewItem({ icon, label, value, hint, mono, span }) {
  return (
    <div className={`al-overview-item ${span ? "al-overview-item--span" : ""}`}>
      <span className="al-overview-item__icon">{icon}</span>
      <div>
        <p className="al-overview-item__label">{label}</p>
        <p className={`al-overview-item__value ${mono ? "al-mono" : ""}`}>
          {value}
          {hint && <span className="al-overview-item__hint">{hint}</span>}
        </p>
      </div>
    </div>
  );
}
