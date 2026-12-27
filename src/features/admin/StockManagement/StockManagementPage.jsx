import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  IconBox,
  IconPackage,
  IconAlertTriangle,
  IconTrash,
  IconCoin,
  IconPlus,
  IconHome,
  IconChevronRight,
  IconArrowDown,
  IconArrowUp,
} from "@tabler/icons-react";

import {
  fetchStockItemsAsync,
  fetchStockCategoriesAsync,
  fetchDashboardCardsAsync,
  fetchMovementHistoryAsync,
  selectDashboardCards,
  openAddItemForm,
  openAddCategoryForm,
  openMovementModal,
} from "@/stateManagement/slices/stockManagement/stockSlice";

import MachineStatCard from "../../admin/machines/table/machineStatCard/MachineStatCard";

import OverviewPanel from "./overview/OverviewPanel";
import StockItemsTable from "./table/StockItemsTable";
import StockFilterBar from "./table/stockFillterBar/StockFilterBar";
import StockPagination from "./table/stockPagination/StockPagination";
import StockItemFormModal from "./form/StockItemFormModal";
import StockCategoryFormModal from "./form/StockCategoryFormModal";
import StockCategoryDeactivateModal from "./delete/StockCategoryDeactivateModal";
import StockItemViewModal from "./view/StockItemViewModal";
import StockItemDeleteModal from "./delete/StockItemDeleteModal";
import StockMovementModal from "./movement/StockMovementModal";
import StockCategoriesPanel from "./categories/StockCategoriesPanel";
import MovementTypePanel from "./movements/MovementTypePanel";
import StockAlertPanel from "./stockAlerts/StockAlerts";
import MovementHistoryPanel from "./movements/MovementHistoryPanel";

import "./StockManagement.css";
import Loader from "@/component/Loader/Loader";
import { formatCompactCurrency } from "@/utils/formateCompactCurrency";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "items", label: "Stock Items" },
  { key: "categories", label: "Stock Categories" },
  { key: "stock-in", label: "Stock In" },
  { key: "stock-out", label: "Stock Out" },
  { key: "stock-alert", label: "Stock Alert" },
  { key: "movements", label: "Movement History" },
];

const ACTION_ROW_TABS = new Set([
  "overview",
  "items",
  "stock-in",
  "stock-out",
  "stock-alert",
  "movements",
  "categories",
]);

const ADD_ITEM_BUTTON_TABS = new Set([
  "items",
  "movements",
  "stock-alert",
  "overview",
]);
const ADD_CATEGORY_BUTTON_TABS = new Set([
  "categories",
  "movements",
  "stock-alert",
  "overview",
]);

const VALID_STOCK_TABS = new Set(TABS.map((t) => t.key));

const StockManagementPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const cards = useSelector(selectDashboardCards);
  const urlTab = searchParams.get("tab");
  const activeTab = VALID_STOCK_TABS.has(urlTab) ? urlTab : "overview";

  const handleTabSelect = (nextTab) => {
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  useEffect(() => {
    dispatch(fetchStockItemsAsync());
    dispatch(fetchDashboardCardsAsync());
    dispatch(fetchStockCategoriesAsync());
  }, [dispatch]);

  useEffect(() => {
    if (activeTab === "movements") {
      dispatch(fetchMovementHistoryAsync());
    }
  }, [activeTab, dispatch]);

  return (
    <div className="sk-page page-loader-host">
      <div className="sk-page-header">
        <div>
          <h1 className="sk-page-title">Stock Management</h1>
          <nav className="sk-breadcrumb">
            <IconHome size={14} />
            <span
              role="button"
              tabIndex={0}
              style={{ cursor: "pointer" }}
              onClick={() => navigate("/dashboard")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") navigate("/dashboard");
              }}
            >
              Home
            </span>
            <IconChevronRight size={13} />
            <span className="sk-bc-current">Inventory</span>
            <IconChevronRight size={13} />
            <span className="sk-bc-current">Stock Management</span>
          </nav>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {ADD_ITEM_BUTTON_TABS.has(activeTab) && (
            <button
              className="sk-btn-add"
              onClick={() => dispatch(openAddItemForm())}
            >
              <IconPlus size={16} stroke={2.5} />
              Add New Stock Item
            </button>
          )}
          {ADD_CATEGORY_BUTTON_TABS.has(activeTab) && (
            <button
              className="sk-btn-add"
              onClick={() => dispatch(openAddCategoryForm())}
            >
              <IconPlus size={16} stroke={2.5} />
              Add New Category
            </button>
          )}
        </div>
      </div>

      <div className="sk-stats-row">
        <MachineStatCard
          icon={IconCoin}
          count={formatCompactCurrency(cards.total_stock_value)}
          sublabel="Total stock value"
          color="var(--brand-indigo)"
          to="/reports/stock"
        />
        <MachineStatCard
          icon={IconBox}
          count={cards.available_items}
          sublabel="Available items"
          color="var(--success)"
          active={activeTab === "items"}
          onClick={() => handleTabSelect("items")}
        />
        <MachineStatCard
          icon={IconAlertTriangle}
          count={cards.low_stock_items}
          sublabel="Low stock items"
          color="#f59e0b"
          to="/stock-alerts?status=low_stock"
        />
        <MachineStatCard
          icon={IconTrash}
          count={cards.out_of_stock_items}
          sublabel="Out of stock items"
          color="var(--error)"
          to="/stock-alerts?status=out_of_stock"
        />
        <MachineStatCard
          icon={IconPackage}
          count={cards.today_stock_in}
          sublabel="Stock in today"
          color="var(--brand-violet)"
          active={activeTab === "stock-in"}
          onClick={() => handleTabSelect("stock-in")}
        />
      </div>

      {ACTION_ROW_TABS.has(activeTab) && (
        <div className="sk-action-row">
          <button
            className="sk-btn-secondary sk-btn-secondary--in"
            onClick={() =>
              dispatch(openMovementModal({ mode: "IN", item: null }))
            }
          >
            <IconArrowDown size={16} />
            Stock In
          </button>
          <button
            className="sk-btn-secondary sk-btn-secondary--out"
            onClick={() =>
              dispatch(openMovementModal({ mode: "OUT", item: null }))
            }
          >
            <IconArrowUp size={16} />
            Stock Out
          </button>
        </div>
      )}

      <nav className="sk-tabs" aria-label="Stock management sections">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={activeTab === tab.key ? "active" : ""}
            onClick={() => handleTabSelect(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "overview" && <OverviewPanel onNavigate={handleTabSelect} />}
      {activeTab === "items" && <StockItemsTabContent />}
      {activeTab === "categories" && <StockCategoriesPanel />}
      {activeTab === "stock-in" && <MovementTypePanel type="IN" />}
      {activeTab === "stock-out" && <MovementTypePanel type="OUT" />}
      {activeTab === "stock-alert" && <StockAlertPanel />}
      {activeTab === "movements" && <MovementHistoryPanel />}

      {/* Rendered once here, not inside individual tab panels, so the
          "Add New ..." buttons work from every tab that shows them. */}
      <StockItemFormModal />
      <StockItemDeleteModal />
      <StockItemViewModal />
      <StockMovementModal />
      <StockCategoryFormModal />
      <StockCategoryDeactivateModal />
    </div>
  );
};

const StockItemsTabContent = () => {
  const loading = useSelector((state) => state.stock.items.loading);

  return (
    <div className="sk-table-card">
      <StockFilterBar />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          overflowX: "auto",
        }}
      >
        <StockItemsTable />
      </div>
      <StockPagination />
      {loading && <Loader />}
    </div>
  );
};

export default StockManagementPage;
