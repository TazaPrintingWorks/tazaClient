import StockCategoryManagement from "../../features/admin/StockManagement/StockManagementPage";

/**
 * Authenticated page wrapper for the IDMP-82 Stock Category Management task.
 * The actual UI and business interactions live in the feature module.
 */
export default function StockCategoryPage() {
  return <StockCategoryManagement />;
}
