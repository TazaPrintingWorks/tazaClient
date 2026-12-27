import Panel from "../Panel";
import "./Table.css";
import "../shared.css";
import { formatETB, statusToClass } from "../../utils/format";

export default function ExpectedIncomeTable({ items = [], onViewAll }) {
  return (
    <Panel title="Expected Income List" onViewAll={onViewAll}>
      {items.length === 0 ? (
        <div className="empty-state">No expected income yet.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Job No.</th>
                <th>Customer</th>
                <th>Status</th>
                <th>Total</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={`${it.job_id}-${i}`}>
                  <td>{it.job_number}</td>
                  <td>{it.customer_name}</td>
                  <td>
                    <span
                      className={`status-pill ${statusToClass(it.job_status)}`}
                    >
                      {it.job_status}
                    </span>
                  </td>
                  <td>{formatETB(it.total_amount)}</td>
                  <td className="cell-muted">{formatETB(it.due_amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
