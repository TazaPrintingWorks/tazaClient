import { useEffect, useState } from "react";
import useModalLock from "../../../../component/lockedModal/useModalLock";
import { useDispatch, useSelector } from "react-redux";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { IconX } from "@tabler/icons-react";
import {
  closeForm,
  selectIsFormOpen,
  selectEditMachine,
  updateMachine,
  addNewMachine,
} from "@/stateManagement/slices/machine/machinesSlice";
import axiosInstance from "../../../../api/axiosInstance";
import ENDPOINTS from "../../../../constants/endpoints";
import "./MachineFormModal.css";
import { useToast } from "../../../../hooks/useToast";

// ── Enums mirrored from backend ───────────────────────────────────────────────
const MACHINE_TYPES = [
  { value: "printer", label: "Printer" },
  { value: "copier", label: "Copier" },
  { value: "scanner", label: "Scanner" },
  { value: "fax", label: "Fax" },
  { value: "multifunction", label: "Multifunction" },
];

const MACHINE_STATUSES = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "MAINTENANCE", label: "Maintenance" },
  { value: "RETIRED", label: "Retired" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
// Backend sends ISO datetime ("2024-01-25T00:00:00"), date input needs "YYYY-MM-DD"
const toDateInput = (isoStr) => {
  if (!isoStr) return "";
  return isoStr.slice(0, 10);
};

// Date input gives "YYYY-MM-DD", backend expects full ISO datetime string
const toISOString = (dateStr) => {
  if (!dateStr) return null;
  return new Date(dateStr).toISOString();
};

// ── Validation schema ─────────────────────────────────────────────────────────
const schema = yup.object({
  machine_code: yup
    .string()
    .max(50, "Max 50 characters")
    .required("Machine code is required"),
  machine_name: yup
    .string()
    .max(100, "Max 100 characters")
    .required("Machine name is required"),
  machine_type: yup.string().required("Machine type is required"),
  location: yup
    .string()
    .max(200, "Max 200 characters")
    .required("Location is required"),
  status: yup
    .string()
    .oneOf(
      MACHINE_STATUSES.map((s) => s.value),
      "Select a valid status",
    )
    .required("Status is required"),
  last_service: yup.string().nullable(),
  next_service: yup.string().nullable(),
  purchase_date: yup.string().nullable(),
  notes: yup.string().nullable(),
});

const EMPTY = {
  machine_code: "",
  machine_name: "",
  machine_type: "",
  location: "",
  status: "active",
  last_service: "",
  next_service: "",
  purchase_date: "",
  notes: "",
};

// ── Sub-components ────────────────────────────────────────────────────────────
const Field = ({
  label,
  name,
  type = "text",
  placeholder,
  register,
  errors,
}) => (
  <div className="mf-group">
    <label className="mf-label">{label}</label>
    <input
      className={`mf-input ${errors[name] ? "mf-input-error" : ""}`}
      type={type}
      placeholder={placeholder}
      {...register(name)}
    />
    {errors[name] && <span className="mf-error">{errors[name].message}</span>}
  </div>
);

const SelectField = ({ label, name, options, register, errors }) => (
  <div className="mf-group">
    <label className="mf-label">{label}</label>
    <select
      className={`mf-select ${errors[name] ? "mf-input-error" : ""}`}
      {...register(name)}
    >
      <option value="">Select {label.toLowerCase()}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
    {errors[name] && <span className="mf-error">{errors[name].message}</span>}
  </div>
);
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

  // Is the current value not one of the predefined options?
  const hasCustomValue =
    value && value !== "custom" && !options.some((o) => o.value === value);

  // Show custom input if:
  // 1. User clicked "Add new..."
  // 2. Editing an existing custom value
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
    <div className="mf-group">
      <label className="mf-label">{label}</label>

      {!isCustom ? (
        <select
          className={`mf-select ${errors[name] ? "mf-input-error" : ""}`}
          {...register(name, {
            onChange: handleSelectChange,
          })}
        >
          <option value="">Select {label.toLowerCase()}</option>

          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}

          <option value="custom">+ Add new...</option>
        </select>
      ) : (
        <div
          className="mf-custom-wrapper"
          style={{ display: "flex", gap: "8px" }}
        >
          <input
            type="text"
            className={`mf-input ${errors[name] ? "mf-input-error" : ""}`}
            placeholder={`Enter custom ${label.toLowerCase()}`}
            {...register(name)}
          />

          <button
            type="button"
            className="mf-btn-icon"
            onClick={handleCancelCustom}
          >
            <IconX size={19} />
          </button>
        </div>
      )}

      {errors[name] && <span className="mf-error">{errors[name].message}</span>}
    </div>
  );
};

// ── Main component ────────────────────────────────────────────────────────────
const MachineFormModal = () => {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);

  const isFormOpen = useSelector(selectIsFormOpen);
  const editMachine = useSelector(selectEditMachine);
  const isEdit = !!editMachine;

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
            machine_code: editMachine.machine_code,
            machine_name: editMachine.machine_name,
            machine_type: editMachine.machine_type,
            location: editMachine.location,
            status: editMachine.status,
            last_service: toDateInput(editMachine.last_service),
            next_service: toDateInput(editMachine.next_service),
            purchase_date: toDateInput(editMachine.purchase_date),
            notes: editMachine.notes ?? "",
          }
        : EMPTY,
    );
  }, [isFormOpen, isEdit, editMachine, reset]);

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
    // Convert date strings back to ISO for the backend
    const payload = {
      ...data,
      last_service: toISOString(data.last_service),
      next_service: toISOString(data.next_service),
      purchase_date: toISOString(data.purchase_date),
      notes: data.notes || null,
    };

    if (isEdit) {
      setLoading(true);
      axiosInstance
        .put(ENDPOINTS.MACHINES.UPDATE(editMachine.id), payload)
        .then((response) => {
          dispatch(
            updateMachine({
              id: editMachine.id,
              ...response.data,
              old_status: editMachine.status,
            }),
          );
          showToast("success", "Machine updated successfully.");
          dispatch(closeForm());
        })
        .catch((error) => {
          showToast("error", error.response?.data || error.message);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(true);
      axiosInstance
        .post(ENDPOINTS.MACHINES.CREATE, payload)
        .then((response) => {
          dispatch(addNewMachine(response.data));
          showToast("success", "Machine added successfully.");
          dispatch(closeForm());
        })
        .catch((error) => {
          showToast("error", error.response?.data || error.message);
        })
        .finally(() => setLoading(false));
    }
  };

  return (
    <div className="mf-overlay" role="presentation" {...overlayProps}>
      <div
        className={`mf-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <div className="mf-header">
          <h2 className="mf-title">
            {isEdit ? "Edit Machine" : "Add New Machine"}
          </h2>
          <button
            className="mf-close"
            type="button"
            onClick={() => dispatch(closeForm())}
          >
            <IconX size={18} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit, onInvalidSubmit)}
          className="mf-form"
          noValidate
        >
          {/* Row 1 — Code + Name */}
          <div className="mf-row">
            <Field
              label="Machine Code"
              name="machine_code"
              placeholder="e.g. MCH-001"
              register={register}
              errors={errors}
            />
            <Field
              label="Machine Name"
              name="machine_name"
              placeholder="e.g. HP LaserJet"
              register={register}
              errors={errors}
            />
          </div>

          {/* Row 2 — Type + Status */}
          <div className="mf-row">
            <SelectFieldOrAddNew
              label="Machine type"
              name="machine_type"
              watch={watch}
              options={MACHINE_TYPES}
              register={register}
              errors={errors}
              setValue={setValue} // Required for controlling state
            />

            <SelectField
              label="Status"
              name="status"
              options={MACHINE_STATUSES}
              register={register}
              errors={errors}
            />
          </div>

          {/* Row 3 — Location (full width) */}
          <Field
            label="Location"
            name="location"
            placeholder="e.g. 2nd Floor, Room 204"
            register={register}
            errors={errors}
          />

          {/* Row 4 — Dates */}
          <div className="mf-row">
            <Field
              label="Last Service"
              name="last_service"
              type="date"
              register={register}
              errors={errors}
            />
            <Field
              label="Next Service"
              name="next_service"
              type="date"
              register={register}
              errors={errors}
            />
            <Field
              label="Purchase Date"
              name="purchase_date"
              type="date"
              register={register}
              errors={errors}
            />
          </div>

          {/* Row 5 — Notes (full width textarea) */}
          <div className="mf-group">
            <label className="mf-label">
              Notes <span className="mf-optional">(optional)</span>
            </label>
            <textarea
              className={`mf-textarea ${errors.notes ? "mf-input-error" : ""}`}
              placeholder="Any remarks or additional information..."
              rows={3}
              {...register("notes")}
            />
            {errors.notes && (
              <span className="mf-error">{errors.notes.message}</span>
            )}
          </div>

          <div className="mf-footer">
            <button
              type="button"
              className="mf-btn-cancel"
              onClick={() => dispatch(closeForm())}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="mf-btn-submit"
              disabled={isSubmitting || loading}
            >
              {isSubmitting || loading
                ? "Saving..."
                : isEdit
                  ? "Save Changes"
                  : "Add Machine"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MachineFormModal;
