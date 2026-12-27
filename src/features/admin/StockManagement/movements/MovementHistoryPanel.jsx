/* eslint-disable react-hooks/set-state-in-effect */
// export default MovementHistoryPanel;
import { useEffect, useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconSearch } from "@tabler/icons-react";
import {
  selectStockMovements,
  selectStockMovementsLoading,
  selectMovementFilters,
  setMovementTypeFilter,
  setMovementPurposeFilter,
  fetchMovementHistoryAsync,
} from "../../../../stateManagement/slices/stockManagement/stockSlice";
import { formatMoney, formatNumber } from "../stockUiHelpers";
import LocalPagination from "../table/stockPagination/LocalPagination";
import MovementActionsCell from "./MovementActionsCell";
import "../table/StockItemsTable.css";
import "../table/stockFillterBar/StockFilterBar.css";
import Loader from "@/component/Loader/Loader";

const MOVEMENT_TYPES = ["All", "IN", "OUT", "ADJUSTMENT"];

const badgeClassFor = (type) => {
  if (type === "IN") return "in_stock";
  if (type === "OUT") return "out_of_stock";
  return "low_stock"; // ADJUSTMENT
};

const MovementHistoryPanel = () => {
  const dispatch = useDispatch();
  const movements = useSelector(selectStockMovements);
  const loading = useSelector(selectStockMovementsLoading);
  const { typeFilter, purposeFilter } = useSelector(selectMovementFilters);

  const [localPurpose, setLocalPurpose] = useState(purposeFilter);
  const isTyping = useRef(false);

  // Same client-side pagination as MovementTypePanel/StockCategoriesPanel
  // — this panel had none before, so the ledger just rendered every row
  // the backend returned in one long scroll.
  const [page, setPage] = useState(1);
  const [itemPerPage, setItemPerPage] = useState(10);

  useEffect(() => {
    if (!isTyping.current) setLocalPurpose(purposeFilter);
  }, [purposeFilter]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (isTyping.current) {
        dispatch(setMovementPurposeFilter(localPurpose));
        dispatch(fetchMovementHistoryAsync());
        isTyping.current = false;
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [localPurpose, dispatch]);

  // Reset to page 1 whenever the underlying result set changes, same
  // reasoning as StockCategoriesPanel — otherwise a filter change can
  // strand the person on a now-empty page.
  useEffect(() => setPage(1), [typeFilter, purposeFilter]);

  const handleTypeChange = (e) => {
    const value = e.target.value === "All" ? "" : e.target.value;
    dispatch(setMovementTypeFilter(value));
    dispatch(fetchMovementHistoryAsync());
  };

  const start = (page - 1) * itemPerPage;
  const pageMovements = movements.slice(start, start + itemPerPage);

  return (
    <div className="sk-table-card">
      <div className="skfb-bar">
        <div className="skfb-search-wrap">
          <IconSearch size={16} className="skfb-search-icon" />
          <input
            className="skfb-search"
            placeholder="Search by purpose (Job, Sale, Damage...)"
            value={localPurpose}
            onChange={(e) => {
              isTyping.current = true;
              setLocalPurpose(e.target.value);
            }}
          />
        </div>
        <div className="skfb-select-wrap">
          <select
            className="skfb-filter-select"
            value={typeFilter || "All"}
            onChange={handleTypeChange}
          >
            {MOVEMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table className="stk-table">
          <thead>
            <tr className="stk-header-row">
              <th className="stk-th">Date</th>
              <th className="stk-th">Item</th>
              <th className="stk-th">Type</th>
              <th className="stk-th">Quantity</th>
              <th className="stk-th">Purpose</th>
              <th className="stk-th">Total Cost</th>
              <th className="stk-th">Registered By</th>
              <th className="stk-th">Action</th>
            </tr>
          </thead>
          <tbody>
            {pageMovements.length === 0 ? (
              <tr>
                <td className="stk-empty" colSpan={8}>
                  No stock movements found.
                </td>
              </tr>
            ) : (
              pageMovements.map((m) => (
                <tr key={m.id} className="stk-row">
                  <td className="stk-td stk-td-muted">
                    {new Date(m.movement_date).toLocaleDateString()}
                  </td>
                  <td className="stk-td stk-td-name">{m.item_name}</td>
                  <td className="stk-td">
                    <span
                      className={`stk-status-badge stk-status-badge--${badgeClassFor(m.movement_type)}`}
                    >
                      {m.movement_type}
                    </span>
                  </td>
                  <td className="stk-td">
                    {formatNumber(m.quantity)} {m.unit}
                  </td>
                  <td className="stk-td stk-td-muted">{m.purpose || "—"}</td>
                  <td className="stk-td stk-td-muted">
                    {formatMoney(m.total_cost)}
                  </td>
                  <td className="stk-td stk-td-muted">
                    {m.registered_by_name || m.registered_by || "—"}
                  </td>
                  <td className="stk-td">
                    <MovementActionsCell movement={m} />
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
        total={movements.length}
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

export default MovementHistoryPanel;
