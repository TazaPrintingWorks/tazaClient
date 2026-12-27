import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import {
  IconArrowDown,
  IconArrowUp,
  IconEdit,
  IconEye,
  IconTrash,
} from "@tabler/icons-react";
import Tooltip from "@/component/tooltip/Tooltip";
import {
  fetchStockItemsAsync,
  openEditItemForm,
  openMovementModal,
  selectAllStockItems,
  setDeleteTarget,
  setViewItem,
} from "@/stateManagement/slices/stockManagement/stockSlice";
import {
  deriveItemStatus,
  getStatusLabel,
  formatNumber,
} from "../stockUiHelpers";
import LocalPagination from "../table/stockPagination/LocalPagination";
import "../table/StockItemsTable.css";
import "./StockAlerts.css";

// There is no backend endpoint for "stock alerts" (GET /stock/alerts
// doesn't exist, and /stock/items only accepts status=ACTIVE|INACTIVE,
// not alert states like REORDER_REQUIRED). Alerts are derived client-side
// from the same item list the rest of the Stock module already has in
// Redux (fetched once by StockManagementPage), same as StockAlertPanel
// does for the row-level "Stock Alert" tab actions.
const ALERT_FILTERS = [
  { value: "ALL", label: "All Alerts" },
  { value: "out_of_stock", label: "Out of Stock" },
  { value: "low_stock", label: "Low Stock" },
  { value: "in_stock", label: "Normal" },
  { value: "inactive", label: "Inactive" },
];

const VALID_ALERT_FILTERS = new Set(ALERT_FILTERS.map((f) => f.value));

export default function StockAlerts() {
  const dispatch = useDispatch();
  const items = useSelector(selectAllStockItems);
  const [searchParams, setSearchParams] = useSearchParams();
  const paramStatus = searchParams.get("status");
  const status = VALID_ALERT_FILTERS.has(paramStatus) ? paramStatus : "ALL";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [itemPerPage, setItemPerPage] = useState(10);

  useEffect(() => {
    if (!items || items.length === 0) {
      dispatch(fetchStockItemsAsync());
    }
  }, [dispatch, items]);

  const handleAlertStatusSelect = (nextStatus) => {
    setPage(1);
    if (!nextStatus || nextStatus === "ALL") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ status: nextStatus }, { replace: true });
    }
  };

  const records = useMemo(
    () =>
      items.map((item) => ({ ...item, alertStatus: deriveItemStatus(item) })),
    [items],
  );

  const stats = useMemo(() => {
    const counts = {
      total: records.length,
      outOfStock: 0,
      lowStock: 0,
      normal: 0,
      inactive: 0,
    };
    for (const r of records) {
      if (r.alertStatus === "out_of_stock") counts.outOfStock += 1;
      if (r.alertStatus === "low_stock") counts.lowStock += 1;
      if (r.alertStatus === "in_stock") counts.normal += 1;
      if (r.alertStatus === "inactive") counts.inactive += 1;
    }
    return counts;
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      const matchesStatus = status === "ALL" || r.alertStatus === status;
      const matchesSearch =
        !q ||
        r.item_name?.toLowerCase().includes(q) ||
        r.item_code?.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [records, status, search]);

  const start = (page - 1) * itemPerPage;
  const pageRecords = filtered.slice(start, start + itemPerPage);

  return (
    <main className="stock-alert-page">
      <section className="stock-alert-hero">
        <div>
          <p className="stock-alert-eyebrow">Inventory Monitoring</p>
          <h1>Stock Alerts</h1>
          <p>
            Monitor stock items by alert status, low quantity, and out-of-stock
            condition.
          </p>
        </div>
      </section>

      <section className="stock-alert-stat-grid">
        <article
          className={`stock-alert-stat-card stock-alert-stat-card--clickable${status === "ALL" ? " stock-alert-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => handleAlertStatusSelect("ALL")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleAlertStatusSelect("ALL");
            }
          }}
        >
          <span>Total Items</span>
          <strong>{stats.total}</strong>
        </article>
        <article
          className={`stock-alert-stat-card stock-alert-danger stock-alert-stat-card--clickable${status === "out_of_stock" ? " stock-alert-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => handleAlertStatusSelect("out_of_stock")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleAlertStatusSelect("out_of_stock");
            }
          }}
        >
          <span>Out of Stock</span>
          <strong>{stats.outOfStock}</strong>
        </article>
        <article
          className={`stock-alert-stat-card stock-alert-warning stock-alert-stat-card--clickable${status === "low_stock" ? " stock-alert-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => handleAlertStatusSelect("low_stock")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleAlertStatusSelect("low_stock");
            }
          }}
        >
          <span>Low Stock</span>
          <strong>{stats.lowStock}</strong>
        </article>
        <article
          className={`stock-alert-stat-card stock-alert-success stock-alert-stat-card--clickable${status === "in_stock" ? " stock-alert-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => handleAlertStatusSelect("in_stock")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleAlertStatusSelect("in_stock");
            }
          }}
        >
          <span>Normal</span>
          <strong>{stats.normal}</strong>
        </article>
        <article
          className={`stock-alert-stat-card stock-alert-stat-card--clickable${status === "inactive" ? " stock-alert-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => handleAlertStatusSelect("inactive")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleAlertStatusSelect("inactive");
            }
          }}
        >
          <span>Inactive</span>
          <strong>{stats.inactive}</strong>
        </article>
      </section>

      <section className="stock-alert-toolbar">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search stock item or code"
          aria-label="Search stock alerts"
        />
        <select
          value={status}
          onChange={(e) => handleAlertStatusSelect(e.target.value)}
          aria-label="Filter by stock alert status"
        >
          {ALERT_FILTERS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </section>

      <section className="stock-alert-table-card">
        <table className="stock-alert-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Available</th>
              <th>Minimum</th>
              <th>Unit</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageRecords.length === 0 ? (
              <tr>
                <td colSpan="6" className="stock-alert-empty-cell">
                  No stock alerts found for the selected status.
                </td>
              </tr>
            ) : (
              pageRecords.map((record) => (
                <tr key={record.id}>
                  <td>{record.item_name}</td>
                  <td>{formatNumber(record.available_quantity)}</td>
                  <td>{formatNumber(record.minimum_stock_level)}</td>
                  <td>{record.unit}</td>
                  <td>
                    <span
                      className={`stock-alert-status stock-alert-status-${record.alertStatus}`}
                    >
                      {getStatusLabel(record.alertStatus)}
                    </span>
                  </td>
                  <td>
                    <div className="stk-action-cell">
                      <Tooltip content="View stock item">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-view"
                          aria-label="View stock item"
                          onClick={() => dispatch(setViewItem(record))}
                        >
                          <IconEye size={15} stroke={2} />
                        </button>
                      </Tooltip>
                      <Tooltip content="Stock In">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-in"
                          aria-label="Stock In"
                          onClick={() =>
                            dispatch(openMovementModal({ mode: "IN", item: record }))
                          }
                        >
                          <IconArrowDown size={15} stroke={2} />
                        </button>
                      </Tooltip>
                      <Tooltip content="Stock Out">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-out"
                          aria-label="Stock Out"
                          onClick={() =>
                            dispatch(openMovementModal({ mode: "OUT", item: record }))
                          }
                        >
                          <IconArrowUp size={15} stroke={2} />
                        </button>
                      </Tooltip>
                      <Tooltip content="Edit stock item">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-edit"
                          aria-label="Edit stock item"
                          onClick={() => dispatch(openEditItemForm(record))}
                        >
                          <IconEdit size={15} stroke={2} />
                        </button>
                      </Tooltip>
                      <Tooltip content="Delete stock item">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-delete"
                          aria-label="Delete stock item"
                          onClick={() => dispatch(setDeleteTarget(record))}
                        >
                          <IconTrash size={15} stroke={2} />
                        </button>
                      </Tooltip>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {filtered.length > 0 && (
          <LocalPagination
            page={page}
            itemPerPage={itemPerPage}
            total={filtered.length}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setItemPerPage(size);
              setPage(1);
            }}
          />
        )}
      </section>
    </main>
  );
}
