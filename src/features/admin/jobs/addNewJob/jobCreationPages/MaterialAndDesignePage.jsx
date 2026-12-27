import { useEffect, useState, useRef } from "react";
import Field, { SelectWrap } from "../components/Field";
import {
  COLOR_OPTIONS,
  DESIGN_REQUIRED_OPTIONS,
  FINISH_OPTIONS,
  MATERIAL_OWNER_OPTIONS,
  SIZE_OPTIONS,
} from "../../data/jobAddOptions";
import { FiTool, FiX, FiPlus, FiMinus } from "react-icons/fi";
import { useSelector } from "react-redux";
import { selectUsers } from "@/stateManagement/slices/user/userSlice";
import { useWatch, Controller } from "react-hook-form";
import axiosInstance from "@/api/axiosInstance";
import { useToast } from "@/hooks/useToast";
import { buildQuery } from "@/utils/queryBuilder";
import { getApiErrorMessage } from "@/utils/phoneInput";

// Custom Async Multi-Select Dropdown Component
function StockSearchSelect({ value = [], onChange, disabled = false }) {
  const { showToast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [retryToken, setRetryToken] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch stocks from backend
  useEffect(() => {
    if (disabled) return;

    const controller = new AbortController();
    const fetchStocks = async () => {
      setLoading(true);
      setFetchError("");
      try {
        const query = {
          skip: 0,
          limit: 20,
        };

        if (searchTerm.trim()) {
          query.search = searchTerm.trim();
        }

        const res = await axiosInstance.get(
          `/stock/items/job-availability?${buildQuery(query)}`,
          { signal: controller.signal },
        );

        if (res.status === 200) {
          const data = Array.isArray(res.data)
            ? res.data
            : res.data?.items || [];
          setOptions(data);
        }
      } catch (err) {
        if (err.name !== "CanceledError" && err.name !== "AbortError" && err.code !== "ERR_CANCELED") {
          setOptions([]);
          setFetchError(getApiErrorMessage(err, "Failed to fetch stock items."));
        }
      } finally {
        setLoading(false);
      }
    };

    const timer = setTimeout(fetchStocks, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm, disabled, retryToken]);

  const handleSelect = (item) => {
    const maxAvailable = item.available_quantity ?? Infinity;
    if (maxAvailable <= 0) {
      showToast("error", "This item is currently out of stock.");
      return;
    }

    // Safely extract item ID regardless of API key variation
    const itemId = String(item.stock_item_id || item.id || "");
    if (!itemId) {
      console.error("Stock item is missing an ID identifier:", item);
      return;
    }

    // Prevent duplicates
    const exists = value.some(
      (selected) => String(selected.stock_item_id || selected.id) === itemId,
    );

    if (!exists) {
      onChange([
        ...value,
        {
          stock_item_id: itemId,
          quantity_used: 1, // Cast directly to Number for Yup
          item_name: item.item_name || "",
          available_quantity: item.available_quantity,
          unit: item.unit || "",
        },
      ]);
    }
    setSearchTerm("");
    setIsOpen(false);
  };

  const handleRemove = (itemId) => {
    if (disabled) return;
    onChange(
      value.filter(
        (item) => String(item.stock_item_id || item.id) !== String(itemId),
      ),
    );
  };

  const handleQuantityChange = (itemId, delta) => {
    if (disabled) return;

    const updated = value.map((item) => {
      const currentId = String(item.stock_item_id || item.id);
      if (currentId === String(itemId)) {
        const currentQty = Number(item.quantity_used || 1);
        const maxAvailable = item.available_quantity ?? Infinity;
        const newQty = currentQty + delta;

        if (newQty < 1) {
          return { ...item, quantity_used: 1 };
        }

        if (newQty > maxAvailable) {
          showToast("error", `Insufficient stock. Available: ${maxAvailable} ${item.unit || "units"}.`);
          return { ...item, quantity_used: Number(maxAvailable) };
        }

        return { ...item, quantity_used: Number(newQty) };
      }
      return item;
    });

    onChange(updated);
  };

  return (
    <div
      className="stockSearchSelect-container"
      ref={containerRef}
      style={{ position: "relative", width: "100%" }}
    >
      {/* Selected Items Pills Display */}
      <div
        className="jobOrderModal-input ita-stock-picker-box"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "8px",
          minHeight: "42px",
          height: "auto",
          padding: "6px 12px",
          cursor: disabled ? "not-allowed" : "text",
        }}
        onClick={() => !disabled && setIsOpen(true)}
      >
        {value.map((item) => {
          const itemId = String(item.stock_item_id || item.id);
          const currentQty = Number(item.quantity_used || 1);
          const maxAvailable = item.available_quantity ?? Infinity;
          const isAtMax = currentQty >= maxAvailable;

          return (
            <span
              key={itemId}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                backgroundColor: "#e2e8f0",
                color: "#1e293b",
                padding: "4px 10px",
                borderRadius: "16px",
                fontSize: "0.85rem",
                fontWeight: 500,
              }}
            >
              <span>{item.item_name}</span>

              {/* Quantity Controls inside Pill */}
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  backgroundColor: "#cbd5e1",
                  borderRadius: "12px",
                  padding: "1px 6px",
                  fontSize: "0.8rem",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {!disabled && (
                  <button
                    type="button"
                    style={{
                      border: "none",
                      background: "none",
                      cursor: currentQty <= 1 ? "not-allowed" : "pointer",
                      padding: 0,
                      display: "flex",
                      opacity: currentQty <= 1 ? 0.4 : 1,
                    }}
                    disabled={currentQty <= 1}
                    onClick={() => handleQuantityChange(itemId, -1)}
                  >
                    <FiMinus size={11} />
                  </button>
                )}

                <span
                  style={{
                    fontWeight: 600,
                    minWidth: "14px",
                    textAlign: "center",
                  }}
                >
                  {currentQty}
                </span>

                {!disabled && (
                  <button
                    type="button"
                    style={{
                      border: "none",
                      background: "none",
                      cursor: isAtMax ? "not-allowed" : "pointer",
                      padding: 0,
                      display: "flex",
                      opacity: isAtMax ? 0.4 : 1,
                    }}
                    disabled={isAtMax}
                    onClick={() => handleQuantityChange(itemId, 1)}
                    title={isAtMax ? `Max stock reached (${maxAvailable})` : ""}
                  >
                    <FiPlus size={11} />
                  </button>
                )}
              </div>

              {/* Remove Pill Icon */}
              {!disabled && (
                <FiX
                  style={{
                    cursor: "pointer",
                    marginLeft: "2px",
                    fontSize: "0.9rem",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(itemId);
                  }}
                />
              )}
            </span>
          );
        })}

        {!disabled && (
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder={value.length === 0 ? "Search stock item..." : ""}
            style={{
              border: "none",
              outline: "none",
              background: "transparent",
              flex: 1,
              minWidth: "120px",
              fontSize: "0.9rem",
            }}
          />
        )}
      </div>

      {/* Backend Options Dropdown */}
      {!disabled && isOpen && (
        <div
          className="searchableSelect-dropdown ita-stock-picker-dropdown"
          style={{
            position: "absolute",
            top: "auto", // The material picker sits near the modal footer; open upward to avoid clipping.
            bottom: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 100,
            maxHeight: "220px",
            overflowY: "auto",
            borderRadius: "8px",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.22)",
            marginTop: "4px",
          }}
        >
          {loading ? (
            <div style={{ padding: "10px", fontSize: "0.85rem", opacity: 0.75 }}>
              Loading stock items...
            </div>
          ) : fetchError ? (
            <div style={{ padding: "10px 12px", fontSize: "0.85rem", color: "#ef4444", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <span>{fetchError}</span>
              <button
                type="button"
                className="jobOrderModal-btnGhost"
                style={{ padding: "4px 10px", fontSize: "0.78rem" }}
                onClick={(e) => {
                  e.stopPropagation();
                  setRetryToken((t) => t + 1);
                }}
              >
                Retry
              </button>
            </div>
          ) : options.length === 0 ? (
            <div style={{ padding: "10px", fontSize: "0.85rem", opacity: 0.75 }}>
              No stocks found
            </div>
          ) : (
            options.map((item) => {
              const optionId = String(item.stock_item_id || item.id);
              const isSelected = value.some(
                (selected) =>
                  String(selected.stock_item_id || selected.id) === optionId,
              );
              const isOutOfStock = item.available_quantity <= 0;

              return (
                <div
                  key={optionId}
                  onClick={() => !isOutOfStock && handleSelect(item)}
                  style={{
                    padding: "8px 12px",
                    cursor: isOutOfStock ? "not-allowed" : "pointer",
                    backgroundColor: isSelected ? "#f1f5f9" : "transparent",
                    opacity: isOutOfStock ? 0.6 : 1,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderBottom: "1px solid #f1f5f9",
                  }}
                >
                  <div>
                    <strong style={{ display: "block", fontSize: "0.875rem" }}>
                      {item.item_name}
                    </strong>
                    <span style={{ fontSize: "0.75rem", color: "#64748b" }}>
                      Code: {item.item_code}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: isOutOfStock ? "#ef4444" : "#475569",
                      fontWeight: isOutOfStock ? 600 : 400,
                    }}
                  >
                    {isOutOfStock
                      ? "Out of Stock"
                      : `Qty: ${item.available_quantity} ${item.unit || ""}`}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default function MaterialAndDesignePage({
  errors,
  register,
  control,
  watch,
  setValue,
  compactStockOnly = false,
}) {
  const employees = useSelector(selectUsers);

  const designRequired = useWatch({
    control,
    name: "design_required",
  });
  const is_edit_mode = watch("is_edit_mode");
  const material_owner = watch("material_owner");
  const selectedStocks = watch("stock_items") || [];

  const isDesignDisabled = designRequired === "no";
  const isDisabledStockSelection = material_owner?.toLowerCase() !== "company";

  useEffect(() => {
    if (isDesignDisabled && setValue) {
      setValue("design_by", "");
    }
  }, [isDesignDisabled, setValue]);

  // Handle root string errors or array object errors from React Hook Form
  const getStockItemsError = () => {
    if (!errors.stock_items) return null;
    if (typeof errors.stock_items.message === "string") {
      return errors.stock_items.message;
    }
    if (Array.isArray(errors.stock_items)) {
      const itemErr = errors.stock_items.find(Boolean);
      return (
        itemErr?.stock_item_id?.message ||
        itemErr?.quantity_used?.message ||
        null
      );
    }
    return null;
  };

  const stockItemsError = getStockItemsError();

  return (
    <div className="jobOrderModal-stepContent">
      <div className="jobOrderModal-sectionHeading">
        <FiTool className="jobOrderModal-sectionIcon" />
        <span>MATERIAL OWNERSHIP &amp; STOCK CHECK</span>
      </div>

      <div className="jobOrderModal-row">
        {!compactStockOnly && <Field
          label="Material Owner"
          error={errors.material_owner}
          htmlFor="material_owner"
        >
          <SelectWrap hasError={!!errors.material_owner}>
            <select
              id="material_owner"
              disabled={is_edit_mode}
              className="jobOrderModal-select"
              {...register("material_owner")}
            >
              {MATERIAL_OWNER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </SelectWrap>
        </Field>}

        <Field
          label="Material Used (Stock Item)"
          error={stockItemsError}
          htmlFor="stock_items"
        >
          <Controller
            name="stock_items"
            control={control}
            disabled={is_edit_mode || isDisabledStockSelection}
            defaultValue={[]}
            render={({ field }) => (
              <StockSearchSelect
                disabled={is_edit_mode || isDisabledStockSelection}
                value={field.value || []}
                onChange={(selectedItems) => field.onChange(selectedItems)}
              />
            )}
          />
        </Field>
      </div>
      {material_owner?.toLowerCase() === "company" && (
        <div className="ita-stock-note" role="status">
          <span>Stock availability is checked again on save and company-owned quantities are deducted with a corresponding OUT movement.</span>
          {selectedStocks.length > 0 && <ul className="ita-stock-usage-list">
            {selectedStocks.map(item => {
              const available = Number(item.available_quantity);
              const requested = Number(item.quantity_used);
              const shortage = Number.isFinite(available) && requested > available;
              return <li key={item.stock_item_id} className={shortage ? "ita-stock-shortage" : ""}>
                <strong>{item.item_name || "Stock item"}</strong>
                <span>Usage: {requested} {item.unit || "units"} · Available: {Number.isFinite(available) ? available : "check on save"} · Remaining: {Number.isFinite(available) ? Math.max(0,available-requested) : "—"}{shortage && " · INSUFFICIENT"}</span>
              </li>;
            })}
          </ul>}
        </div>
      )}

      <div className="jobOrderModal-row ita-advanced-row">
        <Field
          label="Design Required"
          error={errors.design_required}
          htmlFor="design_required"
        >
          <SelectWrap hasError={!!errors.design_required}>
            <select
              id="design_required"
              className="jobOrderModal-select"
              {...register("design_required")}
            >
              {DESIGN_REQUIRED_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </SelectWrap>
        </Field>

        <Field label="Design By" error={errors.design_by} htmlFor="design_by">
          <SelectWrap hasError={!!errors.design_by}>
            <select
              id="design_by"
              className="jobOrderModal-select"
              disabled={isDesignDisabled}
              {...register("design_by")}
            >
              <option value="">Select designer</option>
              {employees?.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name} ({employee.email})
                </option>
              ))}
            </select>
          </SelectWrap>
        </Field>
      </div>

      <div className="jobOrderModal-row ita-advanced-row">
        <Field label="Color" error={errors.color} htmlFor="color">
          <SelectWrap hasError={!!errors.color}>
            <select
              id="color"
              className="jobOrderModal-select"
              {...register("color")}
            >
              <option value="">Select color</option>
              {COLOR_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </SelectWrap>
        </Field>

        <Field label="Finishing" error={errors.finish} htmlFor="finish">
          <SelectWrap hasError={!!errors.finish}>
            <select
              id="finish"
              className="jobOrderModal-select"
              {...register("finish")}
            >
              <option value="">Select finishing</option>
              {FINISH_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </SelectWrap>
        </Field>
      </div>

      <div className="ita-advanced-row"><Field label="Size" error={errors.size} htmlFor="size">
        <SelectWrap hasError={!!errors.size}>
          <select
            id="size"
            className="jobOrderModal-select"
            {...register("size")}
          >
            <option value="">Select size</option>
            {SIZE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </SelectWrap>
      </Field></div>
    </div>
  );
}
