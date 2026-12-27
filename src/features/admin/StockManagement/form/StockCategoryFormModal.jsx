/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconX } from "@tabler/icons-react";
import useModalLock from "../../../../component/lockedModal/useModalLock";
import "../StockModals.css";
import stockManagementService from "../../../../services/stockManagementService";
import {
  closeCategoryForm,
  selectIsCategoryFormOpen,
  selectEditCategory,
  addNewCategory,
  updateCategoryInList,
} from "../../../../stateManagement/slices/stockManagement/stockSlice";
import { useToast } from "../../../../hooks/useToast";

// Helper to extract a user-friendly error message from the backend's
import { getErrorMessage } from "../stockUiHelpers";

const EMPTY = { name: "", description: "" };

const StockCategoryFormModal = () => {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const isOpen = useSelector(selectIsCategoryFormOpen);
  const editCategory = useSelector(selectEditCategory);
  const isEdit = !!editCategory;
  const { lockClassName, overlayProps, containerProps } = useModalLock(isOpen);

  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      isEdit
        ? {
            name: editCategory.name,
            description: editCategory.description || "",
          }
        : EMPTY,
    );
    setError("");
  }, [isOpen, isEdit, editCategory]);

  if (!isOpen) return null;

  const submit = (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Category name is required.");
      return;
    }

    setLoading(true);
    // Backend rejects duplicate names case-insensitively with a 409 — no
    // need to pre-check client-side, just surface that message as-is.
    const request = isEdit
      ? stockManagementService.updateStockCategory(editCategory.id, {
          name: form.name.trim(),
          description: form.description || null,
        })
      : stockManagementService.createStockCategory({
          name: form.name.trim(),
          description: form.description || null,
        });

    request
      .then((saved) => {
        if (isEdit) {
          dispatch(updateCategoryInList(saved));
          showToast("success", "Stock category updated successfully.");
        } else {
          dispatch(addNewCategory(saved));
          showToast("success", "Stock category created successfully.");
        }
        dispatch(closeCategoryForm());
      })
      .catch((err) => setError(getErrorMessage(err))) // was the raw detail/data/message chain

      // .catch((err) =>
      //   setError(
      //     err.response?.data?.detail || err.response?.data || err.message,
      //   ),
      // )
      .finally(() => setLoading(false));
  };

  return (
    <div className="skf-overlay" role="presentation" {...overlayProps}>
      <div
        className={`skf-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <div className="skf-header">
          <h2 className="skf-title">
            {isEdit ? "Edit Category" : "Add New Category"}
          </h2>
          <button
            className="skf-close"
            type="button"
            onClick={() => dispatch(closeCategoryForm())}
          >
            <IconX size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="skf-form" noValidate>
          {error && <span className="skf-error">{error}</span>}

          <div className="skf-group">
            <label className="skf-label">Category Name</label>
            <input
              className="skf-input"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g. Printing Material"
            />
          </div>

          <div className="skf-group">
            <label className="skf-label">
              Description <span className="skf-optional">(optional)</span>
            </label>
            <textarea
              className="skf-textarea"
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="What stock items belong to this category"
            />
          </div>

          <div className="skf-footer">
            <button
              type="button"
              className="skf-btn-cancel"
              onClick={() => dispatch(closeCategoryForm())}
            >
              Cancel
            </button>
            <button type="submit" className="skf-btn-submit" disabled={loading}>
              {loading ? "Saving..." : isEdit ? "Save Changes" : "Add Category"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StockCategoryFormModal;
