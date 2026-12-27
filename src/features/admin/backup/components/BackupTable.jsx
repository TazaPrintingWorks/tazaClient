import { IconDownload, IconRotateClockwise2 } from "@tabler/icons-react";
import "./BackupTable.css";

const TYPE_LABELS = {
  BACKUP: "Backup",
  RESTORE: "Restore",
  CLEAR: "Clear Data",
};

function StatusPill({ status }) {
  const isSuccess = status === "SUCCESS";
  return (
    <span className={`bt-pill ${isSuccess ? "bt-pill--success" : "bt-pill--failed"}`}>
      {isSuccess ? "Success" : "Failed"}
    </span>
  );
}

function formatSize(bytes) {
  if (!bytes) return "-";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export default function BackupTable({ operations, loading, onDownload, onRestore, canDownloadFullReset = false }) {
  if (loading) {
    return <div className="bt-empty">Loading...</div>;
  }

  if (!operations?.length) {
    return <div className="bt-empty">No backup activity yet.</div>;
  }

  return (
    <div className="bt-table-wrap">
      <table className="bt-table">
        <thead>
          <tr>
            <th>Type</th>
            <th>Status</th>
            <th>Initiated By</th>
            <th>Size</th>
            <th>Created</th>
            <th>Downloaded</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {operations.map((op) => (
            <tr key={op.id}>
              <td>{TYPE_LABELS[op.operation_type] || op.operation_type}</td>
              <td>
                <StatusPill status={op.status} />
              </td>
              <td>{op.initiated_by_email}</td>
              <td>{op.operation_type === "BACKUP" ? formatSize(op.size_bytes) : "-"}</td>
              <td>{op.created_at ? new Date(op.created_at).toLocaleString() : "-"}</td>
              <td>{op.downloaded_at ? new Date(op.downloaded_at).toLocaleString() : "Not yet"}</td>
              <td>
                {op.operation_type === "BACKUP" && op.status === "SUCCESS" && (
                  <div className="bt-actions">
                    {(canDownloadFullReset || !op.file_path?.endsWith('.itabak')) && <button
                      type="button"
                      className="bt-action-btn"
                      title="Download"
                      onClick={() => onDownload(op)}
                    >
                      <IconDownload size={16} />
                    </button>}
                    {!op.file_path?.endsWith('.itabak') && <button
                      type="button"
                      className="bt-action-btn bt-action-btn--danger"
                      title="Restore from this backup"
                      onClick={() => onRestore(op)}
                    >
                      <IconRotateClockwise2 size={16} />
                    </button>}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
