import Panel from "../Panel";
import { statusToClass } from "../../utils/format";
import "./Table.css";
import "../shared.css";

const formatDue = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
};

export default function RecentJobsTable({
  jobs = [],
  title = "Active & Recent Jobs",
  viewAll = "/jobs",
}) {
  return (
    <Panel title={title} onViewAll={jobs.length ? viewAll : ""}>
      {jobs.length === 0 ? (
        <div className="empty-state">No active jobs right now.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Job No.</th>
                <th>Customer</th>
                <th>Work</th>
                <th>Stage / Status</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => {
                const displayState = String(j.stage || j.job_status || "").replaceAll("_", " ");
                return (
                  <tr key={j.job_id}>
                    <td>{j.job_number}</td>
                    <td>{j.customer_name || "—"}</td>
                    <td>{j.job_type || "—"}</td>
                    <td>
                      <span
                        className={`status-pill ${statusToClass(j.stage || j.job_status)}`}
                      >
                        {displayState || "—"}
                      </span>
                    </td>
                    <td className={j.is_overdue ? "cell-overdue" : "cell-muted"}>
                      {formatDue(j.due_date)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
