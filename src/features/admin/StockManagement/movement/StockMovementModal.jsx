/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconX, IconSearch, IconChevronDown } from "@tabler/icons-react";
import useModalLock from "../../../../component/lockedModal/useModalLock";
import "../StockModals.css";
import stockManagementService from "@/services/stockManagementService";
import {
  closeMovementModal,
  selectIsMovementModalOpen,
  selectMovementMode,
  selectMovementItem,
  selectAllStockItems,
  fetchStockItemsAsync,
  fetchDashboardCardsAsync,
} from "@/stateManagement/slices/stockManagement/stockSlice";
import { formatNumber, getErrorMessage } from "../stockUiHelpers";
import { useToast } from "@/hooks/useToast";

const todayInputValue = () => new Date().toISOString().slice(0, 10);

const EMPTY_IN = {
  quantity: 1,
  unit_cost: 0,
  supplier_name: "",
  invoice_number: "",
  purchase_date: todayInputValue(),
  notes: "",
};

const EMPTY_OUT = {
  quantity_out: 1,
  unit_cost: 0,
  person_who_took: "",
  purpose: "",
  related_job_id: "",
  related_job_reference: "",
  movement_date: todayInputValue(),
  notes: "",
};

const jobLabel = (job) =>
  `${job.job_number || job.id} — ${job.customer_name || "Unknown Customer"}`;

const RelatedJobPicker = ({
  jobs,
  jobsLoading,
  selectedJobId,
  manualReference,
  onSelectJob,
  onClearJob,
  onManualReferenceChange,
}) => {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const blurTimeout = useRef(null);

  const selectedJob = jobs.find((j) => j.id === selectedJobId) || null;
  const isManualMode = !selectedJob && manualReference !== "";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter((job) => jobLabel(job).toLowerCase().includes(q));
  }, [jobs, query]);

  const handleBlur = () => {
    blurTimeout.current = setTimeout(() => setIsOpen(false), 150);
  };
  const handleFocus = () => {
    if (blurTimeout.current) clearTimeout(blurTimeout.current);
    setIsOpen(true);
  };

  if (selectedJob) {
    return (
      <div className="skf-selected-item">
        <strong>{jobLabel(selectedJob)}</strong>
        <button type="button" className="skf-close" onClick={onClearJob}>
          <IconX size={14} />
        </button>
      </div>
    );
  }

  if (isManualMode) {
    return (
      <div className="skf-group" style={{ gap: "6px" }}>
        <div style={{ display: "flex", gap: "8px" }}>
          <input
            className="skf-input"
            value={manualReference}
            onChange={(e) => onManualReferenceChange(e.target.value)}
            placeholder="IDM-JOB-000001"
          />
          <button
            type="button"
            className="skf-close"
            onClick={() => onManualReferenceChange("")}
            title="Back to job search"
          >
            <IconX size={16} />
          </button>
        </div>
        <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
          Manual reference — no matching job found in the system.
        </span>
      </div>
    );
  }

  return (
    <div className="skjp-wrap">
      <div className="skjp-input-wrap">
        <IconSearch size={15} className="skjp-search-icon" />
        <input
          className="skf-input skjp-input"
          placeholder={
            jobsLoading ? "Loading jobs..." : "Search job number or customer..."
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          disabled={jobsLoading}
        />
        <IconChevronDown size={15} className="skjp-chevron" />
      </div>

      {isOpen && (
        <div className="skjp-dropdown">
          {filtered.length === 0 ? (
            <div className="skjp-empty">
              {jobs.length === 0
                ? "No jobs found."
                : "No jobs match your search."}
            </div>
          ) : (
            filtered.slice(0, 20).map((job) => (
              <button
                type="button"
                key={job.id}
                className="skjp-option"
                onMouseDown={() => {
                  onSelectJob(job.id);
                  setQuery("");
                  setIsOpen(false);
                }}
              >
                {jobLabel(job)}
              </button>
            ))
          )}
          <button
            type="button"
            className="skjp-option skjp-option--manual"
            onMouseDown={() => {
              onManualReferenceChange(" ");
              setIsOpen(false);
            }}
          >
            Job not listed — enter a manual reference
          </button>
        </div>
      )}
    </div>
  );
};

const StockMovementModal = () => {
  const dispatch = useDispatch();
  const { showToast } = useToast();

  const isOpen = useSelector(selectIsMovementModalOpen);
  const mode = useSelector(selectMovementMode);
  const preSelectedItem = useSelector(selectMovementItem);
  const allItems = useSelector(selectAllStockItems);

  const isIn = mode === "IN";
  const { lockClassName, overlayProps, containerProps } = useModalLock(isOpen);

  const [pickedItemId, setPickedItemId] = useState("");
  const [form, setForm] = useState(isIn ? EMPTY_IN : EMPTY_OUT);
  const [purposeSuggestions, setPurposeSuggestions] = useState([]);
  const [jobSuggestions, setJobSuggestions] = useState([]);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const item = useMemo(() => {
    if (preSelectedItem) return preSelectedItem;
    return allItems.find((i) => i.id === pickedItemId) || null;
  }, [preSelectedItem, allItems, pickedItemId]);

  const noItemsAvailable = !preSelectedItem && allItems.length === 0;

  useEffect(() => {
    if (!isOpen) return;
    setPickedItemId(preSelectedItem?.id || "");
    setError("");
  }, [isOpen, preSelectedItem]);

  useEffect(() => {
    if (!isOpen) return;
    setForm({
      ...(isIn ? EMPTY_IN : EMPTY_OUT),
      unit_cost: item?.unit_cost || 0,
    });
  }, [isOpen, item, isIn]);

  useEffect(() => {
    if (!isOpen || isIn) return;

    stockManagementService
      .getPurposeSuggestions()
      .then(setPurposeSuggestions)
      .catch(() => setPurposeSuggestions([]));

    setJobsLoading(true);
    stockManagementService
      .getJobOrderSuggestions(200)
      .then((rows) =>
        setJobSuggestions(Array.isArray(rows) ? rows : rows?.items || []),
      )
      .catch(() => setJobSuggestions([]))
      .finally(() => setJobsLoading(false));
  }, [isOpen, isIn]);

  if (!isOpen) return null;

  const update = (field, value) =>
    setForm((prev) => ({ ...prev, [field]: value }));
  const handleClose = () => dispatch(closeMovementModal());

  const afterSuccess = (message) => {
    showToast("success", message);
    dispatch(fetchStockItemsAsync());
    dispatch(fetchDashboardCardsAsync());
    dispatch(closeMovementModal());
  };

  const submit = (event) => {
    event.preventDefault();
    setError("");

    if (!item) {
      setError("Please select a stock item.");
      return;
    }

    const stockItemId = item.id ?? item.stock_item_id;
    if (!stockItemId) {
      setError("The selected stock item is missing its ID. Refresh the inventory and try again.");
      return;
    }

    if (isIn) {
      const quantity = Number(form.quantity);
      const unitCost = Number(form.unit_cost);
      if (quantity <= 0) return setError("Quantity must be greater than zero.");
      if (unitCost <= 0)
        return setError("Unit cost must be greater than zero.");
      if (!form.purchase_date) return setError("Purchase date is required.");

      setLoading(true);
      stockManagementService
        .registerStockIn({
          stock_item_id: item.id,
          quantity,
          unit: item.unit,
          unit_cost: unitCost,
          supplier_name: form.supplier_name || null,
          invoice_number: form.invoice_number || null,
          purchase_date: new Date(form.purchase_date).toISOString(),
          vat_type: item.vat_type,
          notes: form.notes || null,
        })
        .then(() => afterSuccess("Stock-in registered successfully."))
        .catch((err) => setError(getErrorMessage(err)))
        .finally(() => setLoading(false));
    } else {
      const quantityOut = Number(form.quantity_out);
      const unitCost = Number(form.unit_cost);
      if (quantityOut <= 0)
        return setError("Quantity must be greater than zero.");
      if (quantityOut > item.available_quantity) {
        return setError(
          `Stock-out blocked. Available quantity is only ${formatNumber(item.available_quantity)} ${item.unit}.`,
        );
      }
      if (!form.person_who_took.trim())
        return setError("Person who took the stock is required.");
      if (!form.purpose.trim()) return setError("Purpose is required.");

      setLoading(true);
      stockManagementService
        .registerStockOut({
          stock_item_id: item.id,
          quantity_out: quantityOut,
          unit: item.unit,
          unit_cost: unitCost,
          person_who_took: form.person_who_took.trim(),
          purpose: form.purpose.trim(),
          related_job_id: form.related_job_id || null,
          related_job_reference: form.related_job_id
            ? null
            : (form.related_job_reference || "").trim() || null,
          movement_date: form.movement_date
            ? new Date(form.movement_date).toISOString()
            : undefined,
          notes: form.notes || null,
        })
        .then(() => afterSuccess("Stock-out registered successfully."))
        .catch((err) => setError(getErrorMessage(err)))
        .finally(() => setLoading(false));
    }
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
            {isIn ? "Register Stock-In" : "Register Stock-Out"}
          </h2>
          <button className="skf-close" type="button" onClick={handleClose}>
            <IconX size={18} />
          </button>
        </div>

        {noItemsAvailable ? (
          <div className="skf-form">
            <p
              style={{
                color: "var(--text-muted)",
                fontSize: "13.5px",
                lineHeight: 1.6,
              }}
            >
              There are no stock items yet, so there's nothing to register a{" "}
              {isIn ? "stock-in" : "stock-out"} for. Close this and use{" "}
              <strong>Add New Stock Item</strong> above to add one first.
            </p>
            <div className="skf-footer">
              <button
                type="button"
                className="skf-btn-cancel"
                onClick={handleClose}
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="skf-form" noValidate>
            {error && <span className="skf-error">{error}</span>}

            {!preSelectedItem && (
              <div className="skf-group">
                <label className="skf-label">Stock Item</label>
                <select
                  className="skf-select"
                  value={pickedItemId}
                  onChange={(e) => setPickedItemId(e.target.value)}
                >
                  <option value="">Select stock item</option>
                  {allItems.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.item_code} — {i.item_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {item && (
              <div className="skf-selected-item">
                <strong>{item.item_name}</strong>
                <span>
                  Available: {formatNumber(item.available_quantity)} {item.unit}
                </span>
              </div>
            )}

            {isIn ? (
              <>
                <div className="skf-row">
                  <div className="skf-group">
                    <label className="skf-label">Quantity</label>
                    <input
                      className="skf-input"
                      type="number"
                      min="0.01"
                      step="any"
                      value={form.quantity}
                      onChange={(e) => update("quantity", e.target.value)}
                    />
                  </div>
                  <div className="skf-group">
                    <label className="skf-label">Unit Cost</label>
                    <input
                      className="skf-input"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.unit_cost}
                      onChange={(e) => update("unit_cost", e.target.value)}
                    />
                  </div>
                </div>
                <div className="skf-row">
                  <div className="skf-group">
                    <label className="skf-label">Supplier Name</label>
                    <input
                      className="skf-input"
                      value={form.supplier_name}
                      onChange={(e) => update("supplier_name", e.target.value)}
                      placeholder="Supplier"
                    />
                  </div>
                  <div className="skf-group">
                    <label className="skf-label">Invoice Number</label>
                    <input
                      className="skf-input"
                      value={form.invoice_number}
                      onChange={(e) => update("invoice_number", e.target.value)}
                      placeholder="Invoice No."
                    />
                  </div>
                </div>
                <div className="skf-group">
                  <label className="skf-label">Purchase Date</label>
                  <input
                    className="skf-input"
                    type="date"
                    value={form.purchase_date}
                    onChange={(e) => update("purchase_date", e.target.value)}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="skf-row">
                  <div className="skf-group">
                    <label className="skf-label">Quantity Out</label>
                    <input
                      className="skf-input"
                      type="number"
                      min="0.01"
                      step="any"
                      max={item?.available_quantity}
                      value={form.quantity_out}
                      onChange={(e) => update("quantity_out", e.target.value)}
                    />
                  </div>
                  <div className="skf-group">
                    <label className="skf-label">Unit Cost</label>
                    <input
                      className="skf-input"
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.unit_cost}
                      onChange={(e) => update("unit_cost", e.target.value)}
                    />
                  </div>
                </div>
                <div className="skf-row">
                  <div className="skf-group">
                    <label className="skf-label">Person Who Took</label>
                    <input
                      className="skf-input"
                      value={form.person_who_took}
                      onChange={(e) =>
                        update("person_who_took", e.target.value)
                      }
                      placeholder="Person/team"
                    />
                  </div>
                  <div className="skf-group">
                    <label className="skf-label">Purpose</label>
                    <input
                      className="skf-input"
                      list="skmv-purpose-suggestions"
                      value={form.purpose}
                      onChange={(e) => update("purpose", e.target.value)}
                      placeholder="Job / Sale / Damage / Internal Use..."
                    />
                    <datalist id="skmv-purpose-suggestions">
                      {purposeSuggestions.map((p) => (
                        <option key={p.value} value={p.label} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="skf-row">
                  <div className="skf-group">
                    <label className="skf-label">
                      Related Job{" "}
                      <span className="skf-optional">(optional)</span>
                    </label>
                    <RelatedJobPicker
                      jobs={jobSuggestions}
                      jobsLoading={jobsLoading}
                      selectedJobId={form.related_job_id}
                      manualReference={form.related_job_reference}
                      onSelectJob={(id) => {
                        update("related_job_id", id);
                        update("related_job_reference", "");
                      }}
                      onClearJob={() => update("related_job_id", "")}
                      onManualReferenceChange={(value) => {
                        update("related_job_reference", value);
                        update("related_job_id", "");
                      }}
                    />
                  </div>
                  <div className="skf-group">
                    <label className="skf-label">Movement Date</label>
                    <input
                      className="skf-input"
                      type="date"
                      value={form.movement_date}
                      onChange={(e) => update("movement_date", e.target.value)}
                    />
                  </div>
                </div>
              </>
            )}

            <div className="skf-group">
              <label className="skf-label">
                Notes <span className="skf-optional">(optional)</span>
              </label>
              <textarea
                className="skf-textarea"
                rows={3}
                value={form.notes}
                onChange={(e) => update("notes", e.target.value)}
                placeholder="Optional movement note"
              />
            </div>

            <div className="skf-footer">
              <button
                type="button"
                className="skf-btn-cancel"
                onClick={handleClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`skf-btn-submit ${!isIn ? "skf-btn-submit--warning" : ""}`}
                disabled={loading || !item}
              >
                {loading
                  ? "Saving..."
                  : isIn
                    ? "Register Stock-In"
                    : "Register Stock-Out"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default StockMovementModal;
