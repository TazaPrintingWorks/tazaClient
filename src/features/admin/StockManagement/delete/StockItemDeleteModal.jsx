import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconAlertTriangle, IconX } from "@tabler/icons-react";
import useModalLock from "../../../../component/lockedModal/useModalLock";
import "../StockModals.css";
import stockManagementService from "../../../../services/stockManagementService";
import {
  clearDeleteTarget,
  removeItemFromList,
  selectDeleteTarget,
} from "../../../../stateManagement/slices/stockManagement/stockSlice";
import { useToast } from "../../../../hooks/useToast";
//
import { getErrorMessage } from "../stockUiHelpers";
const StockItemDeleteModal = () => {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const target = useSelector(selectDeleteTarget);
  const { lockClassName, overlayProps, containerProps } = useModalLock(Boolean(target), { autoFocus: false });
  if (!target) return null;

  const handleConfirm = () => {
    setLoading(true);
    stockManagementService
      .deleteStockItem(target.id)
      .then(() => {
        dispatch(removeItemFromList(target.id));
        dispatch(clearDeleteTarget());
        showToast("success", "Stock item deleted successfully.");
      })
      // .catch((error) => {
      //   // Most common case here: backend 400 "Cannot delete an item with
      //   // remaining stock." — surface it as-is instead of a generic
      //   // message so the person knows to Stock-Out to zero first.
      //   showToast(
      //     "error",
      //     error.response?.data?.detail || error.response?.data || error.message,
      //   );
      // })

      .catch((error) => {
        // Most common case: backend 400 "Cannot delete an item with
        // remaining stock." — a plain string, so this still shows as-is.
        // getErrorMessage also covers the cases that used to crash.
        showToast("error", getErrorMessage(error));
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="skd-overlay" role="presentation" {...overlayProps}>
      <div
        className={`skd-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <button className="skd-x" onClick={() => dispatch(clearDeleteTarget())}>
          <IconX size={16} />
        </button>
        <div className="skd-icon-wrap">
          <IconAlertTriangle size={28} stroke={1.8} />
        </div>
        <h3 className="skd-title">Delete Stock Item</h3>
        <p className="skd-desc">
          Are you sure you want to delete <strong>{target.item_name}</strong> (
          {target.item_code})?
          {target.available_quantity > 0 && (
            <>
              {" "}
              This item still has {target.available_quantity} {target.unit} in
              stock — deletion will be blocked until it's brought to zero via
              Stock-Out.
            </>
          )}
        </p>
        <div className="skd-actions">
          <button
            className="skd-btn-cancel"
            onClick={() => dispatch(clearDeleteTarget())}
          >
            Cancel
          </button>
          <button
            className="skd-btn-delete"
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default StockItemDeleteModal;
