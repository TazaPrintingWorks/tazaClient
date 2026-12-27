/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import stockManagementService from "@/services/stockManagementService";
import LocalPagination from "../table/stockPagination/LocalPagination";
import { formatMoney, formatNumber } from "../stockUiHelpers";
import MovementActionsCell from "./MovementActionsCell";
import "../table/StockItemsTable.css";
import Loader from "@/component/Loader/Loader";

// type: "IN" | "OUT" — kept as one component instead of two near-identical
// files since the only difference is the fixed movement_type filter and
// the empty-state copy.
const MovementTypePanel = ({ type }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [itemPerPage, setItemPerPage] = useState(10);

  const loadRows = useCallback(() => {
    setLoading(true);
    stockManagementService
      .getMovementHistory({ movement_type: type, skip: 0, limit: 100 })
      .then((data) => setRows(data))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [type]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const start = (page - 1) * itemPerPage;
  const pageRows = rows.slice(start, start + itemPerPage);

  return (
    <div className="sk-table-card">
      <div style={{ overflowX: "auto" }}>
        <table className="stk-table">
          <thead>
            <tr className="stk-header-row">
              <th className="stk-th">Date</th>
              <th className="stk-th">Item</th>
              <th className="stk-th">Quantity</th>
              <th className="stk-th">
                {type === "IN" ? "Supplier" : "Person Who Took"}
              </th>
              <th className="stk-th">Purpose</th>
              <th className="stk-th">Total Cost</th>
              <th className="stk-th">Registered By</th>
              <th className="stk-th">Action</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td className="stk-empty" colSpan={8}>
                  {loading
                    ? "Loading..."
                    : `No stock-${type === "IN" ? "in" : "out"} movements found.`}
                </td>
              </tr>
            ) : (
              pageRows.map((m) => (
                <tr key={m.id} className="stk-row">
                  <td className="stk-td stk-td-muted">
                    {new Date(m.movement_date).toLocaleDateString()}
                  </td>
                  <td className="stk-td stk-td-name">{m.item_name}</td>
                  <td className="stk-td">
                    {formatNumber(m.quantity)} {m.unit}
                  </td>
                  <td className="stk-td stk-td-muted">
                    {type === "IN"
                      ? m.supplier_name || "—"
                      : m.person_who_took || "—"}
                  </td>
                  <td className="stk-td stk-td-muted">{m.purpose || "—"}</td>
                  <td className="stk-td stk-td-muted">
                    {formatMoney(m.total_cost)}
                  </td>
                  <td className="stk-td stk-td-muted">
                    {m.registered_by_name || m.registered_by || "—"}
                  </td>
                  <td className="stk-td">
                    <MovementActionsCell movement={m} onChanged={loadRows} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <LocalPagination
        page={page}
        itemPerPage={itemPerPage}
        total={rows.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setItemPerPage(size);
          setPage(1);
        }}
      />

      {loading && <Loader />}
    </div>
  );
};

export default MovementTypePanel;
