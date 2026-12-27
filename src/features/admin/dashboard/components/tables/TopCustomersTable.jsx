import Panel from "../Panel";
import { formatETB } from "../../utils/format";
import "./Table.css";
import "../shared.css";

export default function TopCustomersTable({ customers = [] }) {
  const sorted = [...customers].sort((a, b) => b.revenue - a.revenue);

  return (
    <Panel
      title="Top Customers"
      onViewAll={customers.length ? "/reports/customer" : ""}
    >
      {sorted.length === 0 ? (
        <div className="empty-state">No customers yet.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Jobs</th>
                <th>Revenue (ETB)</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((c) => (
                <tr key={c.customer_id}>
                  <td>{c.customer_name}</td>
                  <td className="cell-muted">{c.job_count}</td>
                  <td>{formatETB(c.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
