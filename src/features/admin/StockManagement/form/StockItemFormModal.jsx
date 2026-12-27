import { useEffect, useState } from "react";
import useModalLock from "../../../../component/lockedModal/useModalLock";
import { useDispatch, useSelector } from "react-redux";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { IconX } from "@tabler/icons-react";
import {
  closeItemForm,
  selectIsItemFormOpen,
  selectEditItem,
  selectStockCategories,
  addNewItem,
  updateItemInList,
} from "@/stateManagement/slices/stockManagement/stockSlice";
import stockManagementService from "@/services/stockManagementService";
import "../StockModals.css";
import { useToast } from "@/hooks/useToast";
//
import { getErrorMessage } from "../stockUiHelpers";
// ── Enums ──────────────────────────────────────────────────────────────────
// CONFIRMED against the backend's own 422 validation response (not a
// guess anymore — the earlier 'vat'/'non_vat' and 'active'/'inactive'
// values were wrong and every create/update was failing because of it):
//   VatType:          VAT_INCLUSIVE | VAT_EXCLUSIVE | VAT_EXEMPT
//   StockItemStatus:  ACTIVE | INACTIVE
const VAT_TYPES = [
  { value: "VAT_INCLUSIVE", label: "VAT Inclusive" },
  { value: "VAT_EXCLUSIVE", label: "VAT Exclusive" },
  { value: "VAT_EXEMPT", label: "VAT Exempt" },
];

const ITEM_STATUSES = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
];

const COMMON_UNITS = ["Pcs", "Roll", "Rim", "Bottle", "Box", "Kg", "Liter"];

// ── Validation schema ──────────────────────────────────────────────────────
// Matches CreateStockItem/UpdateStockItem pydantic schemas: item_name
// (min 3), category_id (required uuid), unit (required, <=20 chars),
// vat_type (required), minimum_stock_level (>=0), status, notes optional.
const schema = yup.object({
  item_name: yup
    .string()
    .min(3, "Min 3 characters")
    .max(150, "Max 150 characters")
    .required("Item name is required"),
  category_id: yup.string().required("Category is required"),
  unit: yup.string().max(20, "Max 20 characters").required("Unit is required"),
  vat_type: yup
    .string()
    .oneOf(
      VAT_TYPES.map((v) => v.value),
      "Select a valid VAT type",
    )
    .required("VAT type is required"),
  minimum_stock_level: yup
    .number()
    .typeError("Must be a number")
    .min(0, "Cannot be negative")
    .required("Minimum stock level is required"),
  status: yup
    .string()
    .oneOf(ITEM_STATUSES.map((s) => s.value))
    .required("Status is required"),
  notes: yup.string().nullable(),
});

const EMPTY = {
  item_name: "",
  category_id: "",
  unit: "",
  vat_type: "",
  minimum_stock_level: 0,
  status: "ACTIVE",
  notes: "",
};

// ── Sub-components (same as MachineFormModal's Field/SelectField) ─────────
const Field = ({
  label,
  name,
  type = "text",
  placeholder,
  register,
  errors,
}) => (
  <div className="skf-group">
    <label className="skf-label">{label}</label>
    <input
      className={`skf-input ${errors[name] ? "skf-input-error" : ""}`}
      type={type}
      step={type === "number" ? "any" : undefined}
      min={type === "number" ? "0" : undefined}
      placeholder={placeholder}
      {...register(name)}
    />
    {errors[name] && <span className="skf-error">{errors[name].message}</span>}
  </div>
);

const SelectField = ({ label, name, options, register, errors }) => (
  <div className="skf-group">
    <label className="skf-label">{label}</label>
    <select
      className={`skf-select ${errors[name] ? "skf-input-error" : ""}`}
      {...register(name)}
    >
      <option value="">Select {label.toLowerCase()}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
    {errors[name] && <span className="skf-error">{errors[name].message}</span>}
  </div>
);

// Same "+ Add new..." pattern from MachineFormModal, reused verbatim for Unit
// so people can type a unit that isn't in COMMON_UNITS without us needing a
// backend-managed lookup table for it.
const SelectFieldOrAddNew = ({
  label,
  name,
  options,
  register,
  errors,
  setValue,
  watch,
}) => {
  const [forceCustom, setForceCustom] = useState(false);
  const value = watch(name);
  const hasCustomValue =
    value && value !== "custom" && !options.includes(value);
  const isCustom = forceCustom || hasCustomValue;

  const handleSelectChange = (e) => {
    if (e.target.value === "custom") {
      setForceCustom(true);
      setValue(name, "");
    }
  };

  const handleCancelCustom = () => {
    setForceCustom(false);
    setValue(name, "");
  };

  return (
    <div className="skf-group">
      <label className="skf-label">{label}</label>
      {!isCustom ? (
        <select
          className={`skf-select ${errors[name] ? "skf-input-error" : ""}`}
          {...register(name, { onChange: handleSelectChange })}
        >
          <option value="">Select {label.toLowerCase()}</option>
          {options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
          <option value="custom">+ Add new...</option>
        </select>
      ) : (
        <div style={{ display: "flex", gap: "8px" }}>
          <input
            type="text"
            className={`skf-input ${errors[name] ? "skf-input-error" : ""}`}
            placeholder={`Enter custom ${label.toLowerCase()}`}
            {...register(name)}
          />
          <button
            type="button"
            className="skf-close"
            onClick={handleCancelCustom}
          >
            <IconX size={16} />
          </button>
        </div>
      )}
      {errors[name] && (
        <span className="skf-error">{errors[name].message}</span>
      )}
    </div>
  );
};

const StockItemFormModal = () => {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);

  const isFormOpen = useSelector(selectIsItemFormOpen);
  const editItem = useSelector(selectEditItem);
  const categories = useSelector(selectStockCategories);
  const isEdit = !!editItem;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (!isFormOpen) return;
    reset(
      isEdit
        ? {
            item_name: editItem.item_name,
            category_id: editItem.category_id,
            unit: editItem.unit,
            vat_type: editItem.vat_type,
            minimum_stock_level: editItem.minimum_stock_level,
            status: editItem.status,
            notes: editItem.notes ?? "",
          }
        : EMPTY,
    );
  }, [isFormOpen, isEdit, editItem, reset]);

  const { lockClassName, overlayProps, containerProps } = useModalLock(isFormOpen);

  if (!isFormOpen) return null;

  const onInvalidSubmit = (fieldErrors) => {
    const firstError = Object.values(fieldErrors || {})[0];
    showToast(
      "error",
      firstError?.message || "Please correct the highlighted fields.",
    );
  };

  const onSubmit = (data) => {
    const payload = {
      ...data,
      minimum_stock_level: Number(data.minimum_stock_level),
      notes: data.notes || null,
    };

    setLoading(true);

    // NOTE: create_item on the backend always starts available_quantity
    // at 0 and ignores anything quantity-related in the payload — stock
    // only ever moves via Stock In / Stock Out / Adjustment. That's on
    // purpose (see StockItemService.create_item docstring), not a bug in
    // this form.
    const request = isEdit
      ? stockManagementService.updateStockItem(editItem.id, payload)
      : stockManagementService.createStockItem(payload);

    request
      .then((savedItem) => {
        if (isEdit) {
          dispatch(updateItemInList(savedItem));
          showToast("success", "Stock item updated successfully.");
        } else {
          dispatch(addNewItem(savedItem));
          showToast("success", "Stock item added successfully.");
        }
        dispatch(closeItemForm());
      })
      // .catch((error) => {
      //   showToast(
      //     "error",
      //     error.response?.data?.detail || error.response?.data || error.message,
      //   );
      // })

      .catch((error) => {
        // was: error.response?.data?.detail || error.response?.data || error.message
        // — crashed on 422s where detail is a list of pydantic error objects
        showToast("error", getErrorMessage(error));
      })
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
            {isEdit ? "Edit Stock Item" : "Add New Stock Item"}
          </h2>
          <button
            className="skf-close"
            type="button"
            onClick={() => dispatch(closeItemForm())}
          >
            <IconX size={18} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit, onInvalidSubmit)}
          className="skf-form"
          noValidate
        >
          <Field
            label="Item Name"
            name="item_name"
            placeholder="e.g. A4 Sticker Roll"
            register={register}
            errors={errors}
          />

          <div className="skf-row">
            <SelectField
              label="Category"
              name="category_id"
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
              register={register}
              errors={errors}
            />
            <SelectFieldOrAddNew
              label="Unit"
              name="unit"
              options={COMMON_UNITS}
              register={register}
              errors={errors}
              setValue={setValue}
              watch={watch}
            />
          </div>

          <div className="skf-row">
            <SelectField
              label="VAT Type"
              name="vat_type"
              options={VAT_TYPES}
              register={register}
              errors={errors}
            />
            <Field
              label="Minimum Stock Level"
              name="minimum_stock_level"
              type="number"
              register={register}
              errors={errors}
            />
          </div>

          <div className="skf-row">
            <SelectField
              label="Status"
              name="status"
              options={ITEM_STATUSES}
              register={register}
              errors={errors}
            />
          </div>

          <div className="skf-group">
            <label className="skf-label">
              Notes <span className="skf-optional">(optional)</span>
            </label>
            <textarea
              className={`skf-textarea ${errors.notes ? "skf-input-error" : ""}`}
              placeholder="Any remarks or additional information..."
              rows={3}
              {...register("notes")}
            />
            {errors.notes && (
              <span className="skf-error">{errors.notes.message}</span>
            )}
          </div>

          <div className="skf-footer">
            <button
              type="button"
              className="skf-btn-cancel"
              onClick={() => dispatch(closeItemForm())}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="skf-btn-submit"
              disabled={isSubmitting || loading}
            >
              {isSubmitting || loading
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : "Add Item"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StockItemFormModal;
