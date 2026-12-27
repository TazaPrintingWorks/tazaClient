import { useDispatch, useSelector } from "react-redux";
import useModalLock from "../../../../component/lockedModal/useModalLock";
import {
  IconX,
  IconBox,
  IconCategory,
  IconRuler2,
  IconReceiptTax,
  IconAlertTriangle,
  IconCoin,
  IconNotes,
} from "@tabler/icons-react";
import {
  clearViewItem,
  selectViewItem,
  selectStockCategories,
} from "../../../../stateManagement/slices/stockManagement/stockSlice";
import StockStatusBadge from "../table/stockStatusBadge/StockStatusBadge";
import { formatMoney, formatNumber } from "../stockUiHelpers";
import "../StockModals.css";

const Detail = ({ icon: Icon, label, value }) => (
  <div className="skv-detail-row">
    <div className="skv-detail-icon">
      <Icon size={15} stroke={2} />
    </div>
    <div className="skv-detail-content">
      <span className="skv-detail-label">{label}</span>
      <span className="skv-detail-value">{value ?? "—"}</span>
    </div>
  </div>
);

const StockItemViewModal = () => {
  const dispatch = useDispatch();
  const item = useSelector(selectViewItem);
  const categories = useSelector(selectStockCategories);
  const { lockClassName, overlayProps, containerProps } = useModalLock(Boolean(item), { autoFocus: false });
  if (!item) return null;

  const categoryName =
    categories.find((c) => c.id === item.category_id)?.name || "—";

  return (
    <div className="skv-overlay" role="presentation" {...overlayProps}>
      <div
        className={`skv-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <div className="skv-header">
          <div>
            <h2 className="skv-title">{item.item_name}</h2>
            <span className="skv-code">{item.item_code}</span>
          </div>
          <button
            className="skv-close"
            onClick={() => dispatch(clearViewItem())}
          >
            <IconX size={18} />
          </button>
        </div>

        <div className="skv-body">
          <div className="skv-status-row">
            <StockStatusBadge item={item} />
          </div>

          <div className="skv-details">
            <Detail icon={IconCategory} label="Category" value={categoryName} />
            <Detail icon={IconRuler2} label="Unit" value={item.unit} />
            <Detail
              icon={IconBox}
              label="Available Quantity"
              value={`${formatNumber(item.available_quantity)} ${item.unit}`}
            />
            <Detail
              icon={IconAlertTriangle}
              label="Minimum Stock Level"
              value={`${formatNumber(item.minimum_stock_level)} ${item.unit}`}
            />
            <Detail
              icon={IconReceiptTax}
              label="VAT Type"
              value={item.vat_type === "vat" ? "VAT" : "Non-VAT"}
            />
            <Detail
              icon={IconCoin}
              label="Weighted Unit Cost"
              value={formatMoney(item.unit_cost)}
            />
            <Detail
              icon={IconCoin}
              label="Total Stock Value"
              value={formatMoney(item.stock_value)}
            />
            <Detail icon={IconNotes} label="Notes" value={item.notes} />
          </div>
        </div>

        <div className="skv-footer">
          <button
            className="skv-btn-close"
            onClick={() => dispatch(clearViewItem())}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default StockItemViewModal;
