import StockAlerts from "../../features/admin/StockManagement/stockAlerts/StockAlerts";
import StockItemFormModal from "../../features/admin/StockManagement/form/StockItemFormModal";
import StockItemDeleteModal from "../../features/admin/StockManagement/delete/StockItemDeleteModal";
import StockItemViewModal from "../../features/admin/StockManagement/view/StockItemViewModal";
import StockMovementModal from "../../features/admin/StockManagement/movement/StockMovementModal";

export default function StockAlertsPage() {
  return (
    <>
      <StockAlerts />
      <StockItemFormModal />
      <StockItemDeleteModal />
      <StockItemViewModal />
      <StockMovementModal />
    </>
  );
}
