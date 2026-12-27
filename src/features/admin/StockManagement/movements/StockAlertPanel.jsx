import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconArrowDown,
  IconArrowUp,
  IconEdit,
  IconEye,
  IconTrash,
} from "@tabler/icons-react";
import Tooltip from "@/component/tooltip/Tooltip";
import {
  selectAllStockItems,
  openEditItemForm,
  openMovementModal,
  setDeleteTarget,
  setViewItem,
} from "@/stateManagement/slices/stockManagement/stockSlice";
import LocalPagination from "../shared/LocalPagination";
import StockStatusBadge from "../table/stockStatusBadge/StockStatusBadge";
import { deriveItemStatus, formatNumber } from "../stockUiHelpers";
import "../table/StockItemsTable.css";

// GET /stock/dashboard/low-stock-alerts only covers items where
// 0 < available_quantity <= minimum — it deliberately excludes
// available_quantity <= 0 (see StockDashboardService.get_low_stock_alert).
// "Stock Alert" here means BOTH low stock and out of stock, so this
// filters the already-loaded item list client-side instead of hitting
// that endpoint, same status logic the main Stock Items table uses.
const StockAlertPanel = () => {
  const dispatch = useDispatch();
  const allItems = useSelector(selectAllStockItems);
  const [page, setPage] = useState(1);
  const [itemPerPage, setItemPerPage] = useState(10);

  const alertItems = useMemo(
    () =>
      allItems.filter((item) =>
        ["low_stock", "out_of_stock"].includes(deriveItemStatus(item)),
      ),
    [allItems],
  );

  const start = (page - 1) * itemPerPage;
  const pageItems = alertItems.slice(start, start + itemPerPage);

  return (
    <div className="sk-table-card">
      <div style={{ overflowX: "auto" }}>
        <table className="stk-table">
          <thead>
            <tr className="stk-header-row">
              <th className="stk-th">Item Code</th>
              <th className="stk-th">Item Name</th>
              <th className="stk-th">Available</th>
              <th className="stk-th">Minimum</th>
              <th className="stk-th">Status</th>
              <th className="stk-th">Action</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 ? (
              <tr>
                <td className="stk-empty" colSpan={6}>
                  No low stock or out of stock items — everything's healthy.
                </td>
              </tr>
            ) : (
              pageItems.map((item) => (
                <tr key={item.id} className="stk-row">
                  <td className="stk-td stk-td-code">{item.item_code}</td>
                  <td className="stk-td stk-td-name">{item.item_name}</td>
                  <td className="stk-td">
                    {formatNumber(item.available_quantity)} {item.unit}
                  </td>
                  <td className="stk-td stk-td-muted">
                    {formatNumber(item.minimum_stock_level)} {item.unit}
                  </td>
                  <td className="stk-td">
                    <StockStatusBadge item={item} />
                  </td>
                  <td className="stk-td stk-action-cell">
                    <Tooltip content="View stock item">
                      <button
                        type="button"
                        className="stk-action-btn stk-action-view"
                        aria-label="View stock item"
                        onClick={() => dispatch(setViewItem(item))}
                      >
                        <IconEye size={15} stroke={2} />
                      </button>
                    </Tooltip>
                    <Tooltip content="Stock In">
                      <button
                        type="button"
                        className="stk-action-btn stk-action-in"
                        aria-label="Stock In"
                        onClick={() => dispatch(openMovementModal({ mode: "IN", item }))}
                      >
                        <IconArrowDown size={15} stroke={2} />
                      </button>
                    </Tooltip>
                    <Tooltip content="Stock Out">
                      <button
                        type="button"
                        className="stk-action-btn stk-action-out"
                        aria-label="Stock Out"
                        onClick={() => dispatch(openMovementModal({ mode: "OUT", item }))}
                      >
                        <IconArrowUp size={15} stroke={2} />
                      </button>
                    </Tooltip>
                    <Tooltip content="Edit stock item">
                      <button
                        type="button"
                        className="stk-action-btn stk-action-edit"
                        aria-label="Edit stock item"
                        onClick={() => dispatch(openEditItemForm(item))}
                      >
                        <IconEdit size={15} stroke={2} />
                      </button>
                    </Tooltip>
                    <Tooltip content="Delete stock item">
                      <button
                        type="button"
                        className="stk-action-btn stk-action-delete"
                        aria-label="Delete stock item"
                        onClick={() => dispatch(setDeleteTarget(item))}
                      >
                        <IconTrash size={15} stroke={2} />
                      </button>
                    </Tooltip>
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
        total={alertItems.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setItemPerPage(size);
          setPage(1);
        }}
      />
    </div>
  );
};

export default StockAlertPanel;
