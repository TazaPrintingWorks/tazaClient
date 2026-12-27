import Panel from "../Panel";
import "./Table.css";
import "../shared.css";

export default function DataTable({
  title,
  items = [],
  columns = [],
  emptyMessage = "No data available.",
  viewAll = "",
  rowKey = "id",
}) {
  return (
    <Panel title={title} onViewAll={items.length ? viewAll : ""}>
      {items.length === 0 ? (
        <div className="empty-state">{emptyMessage}</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    className={column.align === "right" ? "text-right" : ""}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {items.map((item, index) => (
                <tr
                  key={
                    typeof rowKey === "function"
                      ? rowKey(item, index)
                      : (item[rowKey] ?? index)
                  }
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={column.align === "right" ? "text-right" : ""}
                    >
                      {column.render
                        ? column.render(item)
                        : (item[column.key] ?? "-")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
