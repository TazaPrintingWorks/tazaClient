/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconArrowDown,
  IconEdit,
  IconEye,
  IconTrash,
} from "@tabler/icons-react";
import stockManagementService from "@/services/stockManagementService";
import Tooltip from "@/component/tooltip/Tooltip";
import {
  openEditItemForm,
  openMovementModal,
  selectAllStockItems,
  setDeleteTarget,
  setViewItem,
} from "@/stateManagement/slices/stockManagement/stockSlice";
import { formatNumber } from "../stockUiHelpers";
import MovementActionsCell from "../movements/MovementActionsCell";
import "../table/StockItemsTable.css";
import Loader from "@/component/Loader/Loader";

// onNavigate lets the "View Items" / "View History" buttons switch the
// parent page's active tab — passed down from StockManagementPage rather
// than owning tab state itself, same relationship the old OverviewPanel
// had with its parent.
const OverviewPanel = ({ onNavigate }) => {
  const dispatch = useDispatch();
  const allItems = useSelector(selectAllStockItems);
  const [lowStock, setLowStock] = useState([]);
  const [recentMovements, setRecentMovements] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(() => {
    setLoading(true);
    Promise.all([
      stockManagementService.getLowStockAlerts(),
      stockManagementService.getRecentMovements(8),
    ])
      .then(([lowStockRows, recentRows]) => {
        setLowStock(lowStockRows);
        setRecentMovements(recentRows);
      })
      .catch(() => {
        setLowStock([]);
        setRecentMovements([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <div className="sk-overview-grid">
      <section className="sk-panel">
        <div className="sk-panel-header">
          <div>
            <h2>Low Stock Alert</h2>
            <p>Items where available stock is at or below minimum level.</p>
          </div>
          <button type="button" onClick={() => onNavigate("stock-alert")}>
            View Items
          </button>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="stk-table is-compact">
            <thead>
              <tr className="stk-header-row">
                <th className="stk-th">Item</th>
                <th className="stk-th">Available</th>
                <th className="stk-th">Minimum</th>
                <th className="stk-th">Action</th>
              </tr>
            </thead>
            <tbody>
              {lowStock.length === 0 ? (
                <tr>
                  <td className="stk-empty" colSpan={4}>
                    {loading ? "Loading..." : "No low stock items."}
                  </td>
                </tr>
              ) : (
                lowStock.slice(0, 5).map((row) => {
                  const fullItem = allItems.find((i) => i.id === (row.item_id || row.id)) || {
                    id: row.item_id || row.id,
                    item_name: row.item_name,
                    item_code: row.item_code,
                    unit: row.unit,
                    available_quantity: row.available_quantity,
                    minimum_stock_level: row.minimum_stock_level,
                  };
                  return (
                  <tr key={row.item_id || row.id} className="stk-row">
                    <td className="stk-td">
                      <strong>{row.item_name}</strong>
                      <div className="stk-td-muted">{row.item_code}</div>
                    </td>
                    <td className="stk-td">
                      {formatNumber(row.available_quantity)} {row.unit}
                    </td>
                    <td className="stk-td stk-td-muted">
                      {formatNumber(row.minimum_stock_level)} {row.unit}
                    </td>
                    <td className="stk-td stk-action-cell">
                      <Tooltip content="View stock item">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-view"
                          aria-label="View stock item"
                          onClick={() => dispatch(setViewItem(fullItem))}
                        >
                          <IconEye size={14} stroke={2} />
                        </button>
                      </Tooltip>
                      <Tooltip content="Stock In">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-in"
                          aria-label="Stock In"
                          onClick={() =>
                            dispatch(
                              openMovementModal({
                                mode: "IN",
                                item: fullItem,
                              }),
                            )
                          }
                        >
                          <IconArrowDown size={14} stroke={2} />
                        </button>
                      </Tooltip>
                      <Tooltip content="Edit stock item">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-edit"
                          aria-label="Edit stock item"
                          onClick={() => dispatch(openEditItemForm(fullItem))}
                        >
                          <IconEdit size={14} stroke={2} />
                        </button>
                      </Tooltip>
                      <Tooltip content="Delete stock item">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-delete"
                          aria-label="Delete stock item"
                          onClick={() => dispatch(setDeleteTarget(fullItem))}
                        >
                          <IconTrash size={14} stroke={2} />
                        </button>
                      </Tooltip>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sk-panel">
        <div className="sk-panel-header">
          <div>
            <h2>Recent Stock Movements</h2>
            <p>Stock ledger is the source of truth for available quantity.</p>
          </div>
          <button type="button" onClick={() => onNavigate("movements")}>
            View History
          </button>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="stk-table is-compact">
            <thead>
              <tr className="stk-header-row">
                <th className="stk-th">Date</th>
                <th className="stk-th">Item</th>
                <th className="stk-th">Type</th>
                <th className="stk-th">Quantity</th>
                <th className="stk-th">Purpose</th>
                <th className="stk-th">Action</th>
              </tr>
            </thead>
            <tbody>
              {recentMovements.length === 0 ? (
                <tr>
                  <td className="stk-empty" colSpan={6}>
                    {loading ? "Loading..." : "No stock movements yet."}
                  </td>
                </tr>
              ) : (
                recentMovements.map((m) => (
                  <tr key={m.id} className="stk-row">
                    <td className="stk-td stk-td-muted">
                      {new Date(m.movement_date).toLocaleDateString()}
                    </td>
                    <td className="stk-td stk-td-name">{m.item_name}</td>
                    <td className="stk-td">
                      <span
                        className={`stk-status-badge stk-status-badge--${m.movement_type === "IN" ? "in_stock" : m.movement_type === "OUT" ? "out_of_stock" : "low_stock"}`}
                      >
                        {m.movement_type}
                      </span>
                    </td>
                    <td className="stk-td">
                      {formatNumber(m.quantity)} {m.unit}
                    </td>
                    <td className="stk-td stk-td-muted">{m.purpose || "—"}</td>
                    <td className="stk-td">
                      <MovementActionsCell movement={m} onChanged={loadOverview} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {loading && <Loader />}
    </div>
  );
};

export default OverviewPanel;
