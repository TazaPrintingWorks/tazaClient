import { useDispatch, useSelector } from "react-redux";
import {
  IconEye,
  IconEdit,
  IconTrash,
  IconArrowDown,
  IconArrowUp,
} from "@tabler/icons-react";
import {
  openEditItemForm,
  setDeleteTarget,
  setViewItem,
  openMovementModal,
  selectStockItemsPage,
  selectStockCategories,
} from "../../../../stateManagement/slices/stockManagement/stockSlice";
import StockStatusBadge from "./stockStatusBadge/StockStatusBadge";
import { formatMoney, formatNumber } from "../stockUiHelpers";
import Tooltip from "@/component/tooltip/Tooltip";
import "./StockItemsTable.css";

// Same column set as MachinesTable, swapped for stock fields. Kept
// "Notes" + tooltip cell because the team liked that pattern on Machines.
const COLS = [
  "Item Code",
  "Item Name",
  "Category",
  "Unit",
  "Available",
  "Status",
  "Unit Cost",
  "Total Value",
  "Notes",
  "Action",
];

const NoteCell = ({ note }) => {
  if (!note) return <span className="stk-td-muted">—</span>;
  return (
    <div className="stk-note-cell">
      <span className="stk-note-text">{note}</span>
      <div className="stk-note-tooltip">{note}</div>
    </div>
  );
};

const StockItemsTable = () => {
  const dispatch = useDispatch();
  const items = useSelector(selectStockItemsPage);
  const categories = useSelector(selectStockCategories);

  // Backend item only carries category_id, not the name — resolve it
  // client-side against the categories we already loaded for the page.
  const categoryName = (categoryId) =>
    categories.find((c) => c.id === categoryId)?.name || "—";

  return (
    <div className="stk-scroll-wrapper">
      <table className="stk-table">
        <thead>
          <tr className="stk-header-row">
            {COLS.map((c) => (
              <th key={c} className="stk-th">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td className="stk-empty" colSpan={COLS.length}>
                No stock items found.
              </td>
            </tr>
          ) : (
            items.map((item) => (
              <tr key={item.id} className="stk-row">
                <td className="stk-td stk-td-code">{item.item_code}</td>
                <td className="stk-td stk-td-name">{item.item_name}</td>
                <td className="stk-td">{categoryName(item.category_id)}</td>
                <td className="stk-td">{item.unit}</td>
                <td className="stk-td">
                  {formatNumber(item.available_quantity)}
                </td>
                <td className="stk-td">
                  <StockStatusBadge item={item} />
                </td>
                <td className="stk-td stk-td-muted">
                  {formatMoney(item.unit_cost)}
                </td>
                <td className="stk-td stk-td-muted">
                  {formatMoney(item.stock_value)}
                </td>
                <td className="stk-td">
                  <NoteCell note={item.notes} />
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
                      onClick={() =>
                        dispatch(openMovementModal({ mode: "IN", item }))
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
                        dispatch(openMovementModal({ mode: "OUT", item }))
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
                      onClick={() => dispatch(openEditItemForm(item))}
                    >
                      <IconEdit size={15} stroke={2} />
                    </button>
                  </Tooltip>
                  <Tooltip content="Delete / Deactivate stock item">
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
  );
};

export default StockItemsTable;
