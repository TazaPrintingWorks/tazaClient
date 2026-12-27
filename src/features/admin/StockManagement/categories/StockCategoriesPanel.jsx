/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconBox,
  IconCategory,
  IconEdit,
  IconEye,
  IconNotes,
  IconRotateClockwise,
  IconSearch,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import Tooltip from "@/component/tooltip/Tooltip";
import LockedModal from "@/component/lockedModal/LockedModal";
import stockManagementService from "@/services/stockManagementService";
import { useToast } from "@/hooks/useToast";
import {
  selectStockCategories,
  selectStockCategoriesLoading,
  openEditCategoryForm,
  setDeactivateCategoryTarget,
  updateCategoryInList,
} from "@/stateManagement/slices/stockManagement/stockSlice";
import { getErrorMessage } from "../stockUiHelpers";
import LocalPagination from "../table/stockPagination/LocalPagination";
import "../table/StockItemsTable.css";
import "../table/stockFillterBar/StockFilterBar.css";
import "../StockModals.css";
import Loader from "@/component/Loader/Loader";

const STATUS_OPTIONS = ["All", "Active", "Inactive"];

const StockCategoriesPanel = () => {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const categories = useSelector(selectStockCategories);
  const loading = useSelector(selectStockCategoriesLoading);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [itemPerPage, setItemPerPage] = useState(10);
  const [viewCategory, setViewCategory] = useState(null);
  const [restoringId, setRestoringId] = useState(null);

  const handleRestoreCategory = async (category) => {
    setRestoringId(category.id);
    try {
      const updated = await stockManagementService.updateStockCategory(category.id, {
        is_active: true,
      });
      dispatch(updateCategoryInList(updated || { ...category, is_active: true }));
      showToast("success", `Category "${category.name}" restored.`);
    } catch (error) {
      showToast("error", getErrorMessage(error));
    } finally {
      setRestoringId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categories.filter((c) => {
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Active" ? c.is_active : !c.is_active);
      return matchesQuery && matchesStatus;
    });
  }, [categories, query, statusFilter]);

  useEffect(() => setPage(1), [query, statusFilter]);

  const start = (page - 1) * itemPerPage;
  const pageCategories = filtered.slice(start, start + itemPerPage);

  return (
    <div className="sk-table-card">
      <div className="skfb-bar">
        <div className="skfb-search-wrap">
          <IconSearch size={16} className="skfb-search-icon" />
          <input
            className="skfb-search"
            placeholder="Search by category name or description"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="skfb-select-wrap">
          <select
            className="skfb-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table className="stk-table">
          <thead>
            <tr className="stk-header-row">
              <th className="stk-th">Category Name</th>
              <th className="stk-th">Description</th>
              <th className="stk-th">Items</th>
              <th className="stk-th">Status</th>
              <th className="stk-th">Action</th>
            </tr>
          </thead>
          <tbody>
            {pageCategories.length === 0 ? (
              <tr>
                <td className="stk-empty" colSpan={5}>
                  No stock categories found.
                </td>
              </tr>
            ) : (
              pageCategories.map((category) => (
                <tr key={category.id} className="stk-row">
                  <td className="stk-td stk-td-name">{category.name}</td>
                  <td className="stk-td stk-td-muted">
                    {category.description || "—"}
                  </td>
                  <td className="stk-td">{category.item_count ?? 0}</td>
                  <td className="stk-td">
                    <span
                      className={`stk-status-badge stk-status-badge--${
                        category.is_active ? "active" : "inactive"
                      }`}
                    >
                      {category.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="stk-td stk-action-cell">
                    <Tooltip content="View category">
                      <button
                        type="button"
                        className="stk-action-btn stk-action-view"
                        aria-label="View category"
                        onClick={() => setViewCategory(category)}
                      >
                        <IconEye size={15} stroke={2} />
                      </button>
                    </Tooltip>
                    <Tooltip content="Edit category">
                      <button
                        type="button"
                        className="stk-action-btn stk-action-edit"
                        aria-label="Edit category"
                        onClick={() => dispatch(openEditCategoryForm(category))}
                      >
                        <IconEdit size={15} stroke={2} />
                      </button>
                    </Tooltip>
                    {category.is_active ? (
                      <Tooltip content="Deactivate category">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-delete"
                          aria-label="Deactivate category"
                          onClick={() =>
                            dispatch(setDeactivateCategoryTarget(category))
                          }
                        >
                          <IconTrash size={15} stroke={2} />
                        </button>
                      </Tooltip>
                    ) : (
                      <Tooltip content="Restore / Activate category">
                        <button
                          type="button"
                          className="stk-action-btn stk-action-in"
                          aria-label="Restore category"
                          disabled={restoringId === category.id}
                          onClick={() => handleRestoreCategory(category)}
                        >
                          <IconRotateClockwise size={15} stroke={2} />
                        </button>
                      </Tooltip>
                    )}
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
        total={filtered.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setItemPerPage(size);
          setPage(1);
        }}
      />

      {loading && <Loader />}

      <LockedModal
        isOpen={Boolean(viewCategory)}
        overlayClassName="skv-overlay"
        containerClassName="skv-container"
        ariaLabel="Category Details"
        autoFocus={false}
      >
        {viewCategory && (
          <>
            <div className="skv-header">
              <div>
                <h2 className="skv-title">{viewCategory.name}</h2>
                <span className="skv-code">
                  {viewCategory.is_active ? "ACTIVE" : "INACTIVE"}
                </span>
              </div>
              <button
                type="button"
                className="skv-close"
                onClick={() => setViewCategory(null)}
                aria-label="Close"
              >
                <IconX size={18} />
              </button>
            </div>
            <div className="skv-body">
              <div className="skv-details">
                <div className="skv-detail-row">
                  <div className="skv-detail-icon">
                    <IconCategory size={15} stroke={2} />
                  </div>
                  <div className="skv-detail-content">
                    <span className="skv-detail-label">Category Name</span>
                    <span className="skv-detail-value">{viewCategory.name}</span>
                  </div>
                </div>
                <div className="skv-detail-row">
                  <div className="skv-detail-icon">
                    <IconBox size={15} stroke={2} />
                  </div>
                  <div className="skv-detail-content">
                    <span className="skv-detail-label">Assigned Items</span>
                    <span className="skv-detail-value">
                      {viewCategory.item_count ?? 0}
                    </span>
                  </div>
                </div>
                <div className="skv-detail-row">
                  <div className="skv-detail-icon">
                    <IconNotes size={15} stroke={2} />
                  </div>
                  <div className="skv-detail-content">
                    <span className="skv-detail-label">Description</span>
                    <span className="skv-detail-value">
                      {viewCategory.description || "—"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div className="skv-footer">
              <button
                type="button"
                className="skv-btn-close"
                onClick={() => setViewCategory(null)}
              >
                Close
              </button>
            </div>
          </>
        )}
      </LockedModal>
    </div>
  );
};

export default StockCategoriesPanel;
