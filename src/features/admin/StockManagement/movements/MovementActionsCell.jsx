import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconArrowDown,
  IconArrowUp,
  IconCalendar,
  IconCoin,
  IconEdit,
  IconEye,
  IconFileInvoice,
  IconNotes,
  IconPackage,
  IconTag,
  IconTrash,
  IconUser,
  IconX,
} from "@tabler/icons-react";
import Tooltip from "@/component/tooltip/Tooltip";
import LockedModal from "@/component/lockedModal/LockedModal";
import ConfirmDangerModal from "@/component/confirmDangerModal/ConfirmDangerModal";
import stockManagementService from "@/services/stockManagementService";
import {
  fetchDashboardCardsAsync,
  fetchMovementHistoryAsync,
  fetchStockItemsAsync,
  openMovementModal,
  selectAllStockItems,
} from "@/stateManagement/slices/stockManagement/stockSlice";
import { useToast } from "@/hooks/useToast";
import { formatMoney, formatNumber, getErrorMessage } from "../stockUiHelpers";
import "../StockModals.css";
import "../table/StockItemsTable.css";

const PURPOSE_OPTIONS = [
  "PURCHASE",
  "JOB",
  "SALE",
  "DAMAGE",
  "INTERNAL_USE",
  "ADJUSTMENT",
  "OTHER",
];

const DetailRow = ({ icon: Icon, label, value }) => (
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

/**
 * Reusable single-row action cell (View, Stock In/Out, Edit/Update, Delete/Reverse)
 * for all stock movement tables.
 */
export default function MovementActionsCell({ movement, onChanged }) {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const allItems = useSelector(selectAllStockItems);

  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [form, setForm] = useState({
    purpose: movement?.purpose || "",
    supplier_name: movement?.supplier_name || "",
    person_who_took: movement?.person_who_took || "",
    invoice_number: movement?.invoice_number || "",
    notes: movement?.notes || "",
  });

  if (!movement) return null;

  const mType = String(movement.movement_type || "").toUpperCase();
  const linkedItem = allItems.find((i) => i.id === movement.stock_item_id) || {
    id: movement.stock_item_id,
    item_name: movement.item_name,
    unit: movement.unit,
    available_quantity: movement.available_quantity ?? 0,
  };

  const refreshAll = () => {
    dispatch(fetchStockItemsAsync());
    dispatch(fetchDashboardCardsAsync());
    dispatch(fetchMovementHistoryAsync());
    if (onChanged) onChanged();
  };

  const openEditModal = () => {
    setForm({
      purpose: movement.purpose || "",
      supplier_name: movement.supplier_name || "",
      person_who_took: movement.person_who_took || "",
      invoice_number: movement.invoice_number || "",
      notes: movement.notes || "",
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await stockManagementService.updateStockMovement(movement.id, {
        purpose: form.purpose.trim(),
        supplier_name: form.supplier_name.trim(),
        person_who_took: form.person_who_took.trim(),
        invoice_number: form.invoice_number.trim(),
        notes: form.notes.trim(),
      });
      showToast("success", "Stock movement updated.");
      setEditOpen(false);
      refreshAll();
    } catch (error) {
      showToast("error", getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await stockManagementService.deleteStockMovement(movement.id);
      showToast("success", "Stock movement reversed and deleted.");
      setDeleteOpen(false);
      refreshAll();
    } catch (error) {
      const msg = getErrorMessage(error);
      setDeleteError(msg);
      showToast("error", msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="stk-action-cell">
        <Tooltip content="View movement details">
          <button
            type="button"
            className="stk-action-btn stk-action-view"
            aria-label="View movement details"
            onClick={() => setViewOpen(true)}
          >
            <IconEye size={15} stroke={2} />
          </button>
        </Tooltip>

        <Tooltip content={mType === "OUT" ? "Record Stock Out for Item" : "Record Stock In for Item"}>
          <button
            type="button"
            className={`stk-action-btn ${mType === "OUT" ? "stk-action-out" : "stk-action-in"}`}
            aria-label={mType === "OUT" ? "Stock Out item" : "Stock In item"}
            onClick={() =>
              dispatch(
                openMovementModal({
                  mode: mType === "OUT" ? "OUT" : "IN",
                  item: linkedItem,
                }),
              )
            }
          >
            {mType === "OUT" ? (
              <IconArrowUp size={15} stroke={2} />
            ) : (
              <IconArrowDown size={15} stroke={2} />
            )}
          </button>
        </Tooltip>

        <Tooltip content="Edit / Update movement">
          <button
            type="button"
            className="stk-action-btn stk-action-edit"
            aria-label="Edit movement"
            onClick={openEditModal}
          >
            <IconEdit size={15} stroke={2} />
          </button>
        </Tooltip>

        <Tooltip content="Reverse & delete movement">
          <button
            type="button"
            className="stk-action-btn stk-action-delete"
            aria-label="Delete movement"
            onClick={() => {
              setDeleteError("");
              setDeleteOpen(true);
            }}
          >
            <IconTrash size={15} stroke={2} />
          </button>
        </Tooltip>
      </div>

      <LockedModal
        isOpen={viewOpen}
        overlayClassName="skv-overlay"
        containerClassName="skv-container"
        ariaLabel="Stock Movement Details"
        autoFocus={false}
      >
        <div className="skv-header">
          <div>
            <h2 className="skv-title">{movement.item_name || "Stock Movement"}</h2>
            <span className="skv-code">{mType || "MOVEMENT"}</span>
          </div>
          <button
            type="button"
            className="skv-close"
            onClick={() => setViewOpen(false)}
            aria-label="Close"
          >
            <IconX size={18} />
          </button>
        </div>

        <div className="skv-body">
          <div className="skv-details">
            <DetailRow
              icon={IconCalendar}
              label="Movement Date"
              value={
                movement.movement_date
                  ? new Date(movement.movement_date).toLocaleString()
                  : "—"
              }
            />
            <DetailRow
              icon={IconPackage}
              label="Quantity"
              value={`${formatNumber(movement.quantity)} ${movement.unit || ""}`.trim()}
            />
            <DetailRow
              icon={IconCoin}
              label="Total Cost"
              value={formatMoney(movement.total_cost)}
            />
            <DetailRow
              icon={IconTag}
              label="Purpose"
              value={movement.purpose || "—"}
            />
            {mType === "IN" ? (
              <DetailRow
                icon={IconUser}
                label="Supplier"
                value={movement.supplier_name || "—"}
              />
            ) : (
              <DetailRow
                icon={IconUser}
                label="Person Who Took"
                value={movement.person_who_took || "—"}
              />
            )}
            <DetailRow
              icon={IconFileInvoice}
              label="Invoice / Job Reference"
              value={movement.invoice_number || movement.related_job_reference || "—"}
            />
            <DetailRow
              icon={IconUser}
              label="Registered By"
              value={movement.registered_by_name || movement.registered_by || "—"}
            />
            <DetailRow
              icon={IconNotes}
              label="Notes"
              value={movement.notes || "—"}
            />
          </div>
        </div>

        <div className="skv-footer">
          <button
            type="button"
            className="skv-btn-close"
            onClick={() => setViewOpen(false)}
          >
            Close
          </button>
        </div>
      </LockedModal>

      <LockedModal
        isOpen={editOpen}
        overlayClassName="skf-overlay"
        containerClassName="skf-container"
        ariaLabel="Update Stock Movement"
      >
        <div className="skf-header">
          <h2 className="skf-title">Update Stock Movement</h2>
          <button
            type="button"
            className="skf-close"
            onClick={() => !saving && setEditOpen(false)}
            aria-label="Close"
          >
            <IconX size={18} />
          </button>
        </div>

        <form className="skf-form" onSubmit={handleSaveEdit}>
          <div className="skf-selected-item">
            <strong>{movement.item_name}</strong>
            <span>
              {mType} · {formatNumber(movement.quantity)} {movement.unit}
            </span>
          </div>

          <div className="skf-row">
            <div className="skf-group">
              <label className="skf-label">Purpose</label>
              <input
                list="stk-movement-purpose-list"
                className="skf-input"
                value={form.purpose}
                onChange={(e) => setForm((p) => ({ ...p, purpose: e.target.value }))}
                placeholder="e.g. PURCHASE, JOB, INTERNAL_USE"
              />
              <datalist id="stk-movement-purpose-list">
                {PURPOSE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </div>

            {mType === "IN" ? (
              <div className="skf-group">
                <label className="skf-label">
                  Supplier Name <span className="skf-optional">(optional)</span>
                </label>
                <input
                  className="skf-input"
                  value={form.supplier_name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, supplier_name: e.target.value }))
                  }
                  placeholder="Supplier name"
                />
              </div>
            ) : (
              <div className="skf-group">
                <label className="skf-label">
                  Person Who Took <span className="skf-optional">(optional)</span>
                </label>
                <input
                  className="skf-input"
                  value={form.person_who_took}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, person_who_took: e.target.value }))
                  }
                  placeholder="Employee / recipient"
                />
              </div>
            )}
          </div>

          <div className="skf-group">
            <label className="skf-label">
              Invoice Number <span className="skf-optional">(optional)</span>
            </label>
            <input
              className="skf-input"
              value={form.invoice_number}
              onChange={(e) =>
                setForm((p) => ({ ...p, invoice_number: e.target.value }))
              }
              placeholder="Invoice / receipt reference"
            />
          </div>

          <div className="skf-group">
            <label className="skf-label">
              Notes <span className="skf-optional">(optional)</span>
            </label>
            <textarea
              className="skf-textarea"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Update movement remarks..."
            />
          </div>

          <div className="skf-footer">
            <button
              type="button"
              className="skf-btn-cancel"
              onClick={() => setEditOpen(false)}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="skf-btn-submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </LockedModal>

      <ConfirmDangerModal
        isOpen={deleteOpen}
        title="Delete & Reverse Stock Movement"
        targetLabel={`${movement.item_name} (${mType} ${formatNumber(movement.quantity)} ${movement.unit || ""})`}
        warningText="Deleting this movement will reverse its quantity change on the stock item balance and remove any auto-linked Stock-In expense record."
        impactItems={[
          "Stock available quantity will be adjusted automatically",
          "Cannot delete Stock-In if those units were already consumed",
          "Auto-created expense entry for this movement will be removed",
        ]}
        confirmLabel="Reverse & Delete"
        loading={deleting}
        errorMessage={deleteError}
        onConfirm={handleDeleteConfirm}
        onClose={() => !deleting && setDeleteOpen(false)}
      />
    </>
  );
}
