import { FiEye, FiInbox } from "react-icons/fi";
import ActionBadge from "./ActionBadge";
import {
  formatRelativeTime,
  formatDateTime,
  getActorEmail,
  getActorRole,
  truncateId,
  humanizeEntity,
} from "../utils/formatters";

const SKELETON_ROWS = 8;

export default function AuditLogTable({ logs, loading, onViewDetail }) {
  if (loading) {
    return (
      <div className="al-table-wrap">
        <table className="al-table">
          <TableHead />
          <tbody>
            {Array.from({ length: SKELETON_ROWS }).map((_, i) => (
              <tr key={i} className="al-row al-row--skeleton">
                {Array.from({ length: 6 }).map((__, j) => (
                  <td key={j}>
                    <span className="al-skeleton-bar" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (!logs.length) {
    return (
      <div className="al-table-wrap">
        <table className="al-table">
          <TableHead />
        </table>
        <div className="al-empty">
          <FiInbox className="al-empty__icon" />
          <p className="al-empty__title">No audit events found</p>
          <p className="al-empty__subtitle">
            Try adjusting or clearing your filters.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="al-table-wrap">
      <table className="al-table">
        <TableHead />
        <tbody>
          {logs.map((log) => {
            const actor = getActorEmail(log);
            return (
              <tr
                key={log.id}
                className="al-row"
                onClick={() => onViewDetail(log)}
                title={formatDateTime(log.created_at)}
              >
                <td>
                  <span className="al-cell-time">
                    {formatRelativeTime(log.created_at)}
                  </span>
                </td>
                <td>
                  <div className="al-cell-actor">
                    <span className="al-cell-actor__email">
                      {actor || "System"}
                    </span>
                    <span className="al-cell-actor__role">
                      {getActorRole(log)}
                    </span>
                  </div>
                </td>
                <td>
                  <ActionBadge action={log.action} />
                </td>
                <td>
                  <span className="al-cell-entity">{log.entity_display || humanizeEntity(log.entity_type)}</span>
                  {log.entity_id && log.entity_id !== "None" && (
                    <span className="al-cell-entity__id">
                      {truncateId(log.entity_id)}
                    </span>
                  )}
                </td>
                <td>
                  <span className="al-cell-muted">{log.ip_address || "—"}</span>
                </td>
                <td className="al-cell-action">
                  <button
                    type="button"
                    className="al-icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onViewDetail(log);
                    }}
                    aria-label="View details"
                  >
                    <FiEye />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TableHead() {
  return (
    <thead>
      <tr>
        <th>Time</th>
        <th>Actor</th>
        <th>Action</th>
        <th>Entity</th>
        <th>IP address</th>
        <th aria-label="Actions" />
      </tr>
    </thead>
  );
}
