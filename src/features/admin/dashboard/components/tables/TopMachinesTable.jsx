import Panel from "../Panel";
import { formatETB } from "../../utils/format";
import "./Table.css";
import "../shared.css";

export default function TopMachinesTable({ machines = [] }) {
  return (
    <Panel
      title="Top Machines (By Revenue)"
      onViewAll={machines.length ? "/machines" : ""}
    >
      {machines.length === 0 ? (
        <div className="empty-state">No machine activity yet.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Machine Name</th>
                <th>Jobs</th>
                <th>Revenue (ETB)</th>
              </tr>
            </thead>
            <tbody>
              {machines.map((m) => (
                <tr key={m.machine_id}>
                  <td>{m.machine_name}</td>
                  <td className="cell-muted">{m.job_count}</td>
                  <td>{formatETB(m.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
