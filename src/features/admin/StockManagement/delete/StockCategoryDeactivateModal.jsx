import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconAlertTriangle, IconX } from "@tabler/icons-react";
import useModalLock from "../../../../component/lockedModal/useModalLock";
import "../StockModals.css";
import stockManagementService from "../../../../services/stockManagementService";
import {
  clearDeactivateCategoryTarget,
  deactivateCategoryInList,
  selectDeactivateCategoryTarget,
} from "../../../../stateManagement/slices/stockManagement/stockSlice";
import { useToast } from "../../../../hooks/useToast";
//
import { getErrorMessage } from "../stockUiHelpers";

const StockCategoryDeactivateModal = () => {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const target = useSelector(selectDeactivateCategoryTarget);
  const { lockClassName, overlayProps, containerProps } = useModalLock(Boolean(target), { autoFocus: false });
  if (!target) return null;

  const handleConfirm = () => {
    setLoading(true);
    stockManagementService
      .deactivateStockCategory(target.id)
      .then(() => {
        dispatch(deactivateCategoryInList(target.id));
        dispatch(clearDeactivateCategoryTarget());
        showToast("success", "Stock category deactivated successfully.");
      })
      // .catch((err) =>
      //   showToast(
      //     "error",
      //     err.response?.data?.detail || err.response?.data || err.message,
      //   ),
      // )
      .catch((err) => showToast("error", getErrorMessage(err)))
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
        <button
          className="skd-x"
          onClick={() => dispatch(clearDeactivateCategoryTarget())}
        >
          <IconX size={16} />
        </button>
        <div className="skd-icon-wrap">
          <IconAlertTriangle size={28} stroke={1.8} />
        </div>
        <h3 className="skd-title">Deactivate Category</h3>
        <p className="skd-desc">
          Deactivate <strong>{target.name}</strong>? Existing stock items keep
          referencing it for reporting — this does not delete any history.
        </p>
        <div className="skd-actions">
          <button
            className="skd-btn-cancel"
            onClick={() => dispatch(clearDeactivateCategoryTarget())}
          >
            Cancel
          </button>
          <button
            className="skd-btn-delete"
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? "Deactivating..." : "Deactivate"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default StockCategoryDeactivateModal;
