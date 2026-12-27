import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconChevronDown,
  IconPlus,
  IconPaperclip,
  IconX,
  IconRoute,
} from "@tabler/icons-react";
import {
  fetchJobPriceListAsync,
  selectJobPriceList,
  selectJobPriceListError,
  selectJobPriceListLoading,
} from "@/stateManagement/pricing/pricingSlice";
import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import { useToast } from "@/hooks/useToast";
import Field from "../components/Field";
import MachineAssignmentField from "./MachineAssignmentField";
import { MATERIAL_OWNER_OPTIONS } from "../../data/jobAddOptions";

const PRESET_UNITS = [
  { value: "msqr", label: "msqr" },
  { value: "pcs", label: "pcs" },
  { value: "sheet", label: "sheet" },
  { value: "rolle", label: "rolle" },
];

const PRESET_UNIT_VALUES = new Set(PRESET_UNITS.map((u) => u.value));

const normalizeUnitPreset = (rawUnit) => {
  const u = String(rawUnit || "").trim().toLowerCase();
  if (!u || u === "piece" || u === "pieces" || u === "pc") return "pcs";
  if (u === "roll" || u === "rolls") return "rolle";
  if (u === "sqm" || u === "m2" || u === "m²") return "msqr";
  if (u === "sheets") return "sheet";
  return u;
};

export default function QuickJobDetails({
  register,
  watch,
  setValue,
  errors,
  initialMachine,
  isEditMode,
  designers = [],
  onAddAnotherJob = null,
  editingQueueIndex = null,
}) {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const pricing = useSelector(selectJobPriceList);
  const priceListLoading = useSelector(selectJobPriceListLoading);
  const priceListError = useSelector(selectJobPriceListError);

  const jobType = watch("job_type") || "";
  const serviceCategory = String(watch("service_category") || "PRINTING").toUpperCase();
  const productionType = String(watch("production_type") || "SAMPLE").toUpperCase();
  const designRequired = watch("design_required") === "yes";
  const currentUnit = String(watch("unit") || "pcs").trim();
  const attachmentName = watch("attachment_name") || "";
  const attachmentUrl = watch("attachment_url") || "";

  const [open, setOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [customUnitMode, setCustomUnitMode] = useState(false);
  const wrapper = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    dispatch(fetchJobPriceListAsync({ force: true }));
  }, [dispatch]);

  useEffect(() => {
    const close = (e) => {
      if (!wrapper.current?.contains(e.target)) {
        setOpen(false);
        setIsFiltering(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const isKnownPreset = PRESET_UNIT_VALUES.has(currentUnit.toLowerCase());
  const showCustomUnitInput = customUnitMode || (!isKnownPreset && Boolean(currentUnit));

  const preset = pricing.find((p) => String(p.id) === String(jobType));
  const typedText = preset?.item_name || jobType;
  const activePricingItems = pricing.filter((p) => p.active !== false);
  const queryText = isFiltering ? typedText.trim().toLowerCase() : "";
  const matches = queryText
    ? activePricingItems.filter((p) => {
        const name = String(p.item_name || "").toLowerCase();
        const linked = String(p.linked_job_type || "").toLowerCase();
        return name.includes(queryText) || linked.includes(queryText);
      })
    : activePricingItems;

  const inferCategory = (name) =>
    /(garment|sewing|tailor|textile|t-shirt|shirt|hoodie|uniform)/i.test(String(name || ""))
      ? "GARMENT"
      : "PRINTING";

  const applyPreset = (item) => {
    setValue("job_type", item.id, { shouldValidate: true });
    const mappedUnit = normalizeUnitPreset(item.unit);
    setValue("unit", mappedUnit, { shouldValidate: true });
    setCustomUnitMode(!PRESET_UNIT_VALUES.has(mappedUnit));
    setValue("unit_price", Number(item.unit_price), { shouldValidate: true });
    const nextVatRate =
      item.vat_type === "NON_VAT" || item.default_vat_enabled === false ? "0" : "15";
    setValue("vat_rate", nextVatRate, { shouldValidate: true });
    setValue("vat_enabled", nextVatRate === "0" ? "no_vat" : "vat");
    if (!isEditMode) {
      setValue("service_category", inferCategory(item.item_name || item.linked_job_type), {
        shouldValidate: true,
      });
      setValue("material_owner", item.material_owner?.toLowerCase() || "customer");
      setValue("machine_id", item.default_machine_id || "", { shouldValidate: true });
    }
    setIsFiltering(false);
    setOpen(false);
  };

  const handleAttachmentSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    setUploadingFile(true);
    try {
      const res = await axiosInstance.post(ENDPOINTS.JOBS.UPLOAD_ATTACHMENT, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setValue("attachment_name", res.data?.attachment_name || file.name, { shouldDirty: true });
      setValue("attachment_url", res.data?.attachment_url || "", { shouldDirty: true });
      showToast("success", `Attached "${file.name}".`);
    } catch (err) {
      showToast("error", err?.userMessage || "Could not upload attachment.");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const destinationFloor =
    serviceCategory === "GARMENT" ? "6th Floor (Garment)" : "2nd Floor (Printing)";
  const sampleRequired = productionType === "SAMPLE";
  const routeSteps = [
    designRequired ? "Design Desk" : null,
    sampleRequired ? "Sample Desk" : null,
    "Production Queue",
    "Finance & Delivery",
  ].filter(Boolean);

  const assignableDesigners = designers.filter((u) => {
    const r = String(u.role || "").toLowerCase();
    return !r || r === "designer" || r === "second_manager" || r === "admin";
  });

  return (
    <div className="ita-quick-job-fields">
      <div className="jobOrderModal-sectionHeading ita-job-heading-row">
        <span>JOB DETAILS</span>
        {!isEditMode && typeof onAddAnotherJob === "function" && (
          <button
            type="button"
            className="ita-add-another-btn"
            onClick={onAddAnotherJob}
          >
            <IconPlus size={14} stroke={2.5} />
            {editingQueueIndex !== null
              ? `Save Job #${editingQueueIndex + 1} & Add Another`
              : "Add Another Job"}
          </button>
        )}
      </div>

      {/* Row 1 (4 columns): Job Type | Job Category | Production Type | Required Design */}
      <div className="taza-grid-4">
        <Field label="Job Type *" error={errors.job_type} htmlFor="ita_job_type">
          <div ref={wrapper} className="ita-quick-type-select">
            <div className="ita-quick-type-inputWrap">
              <input
                id="ita_job_type"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={open && !isEditMode}
                autoComplete="off"
                data-lpignore="true"
                data-form-type="other"
                className={`jobOrderModal-input ita-quick-type-input ${errors.job_type ? "jobOrderModal-inputError" : ""}`}
                value={typedText}
                disabled={isEditMode}
                placeholder="Choose or type job..."
                onFocus={() => {
                  setIsFiltering(false);
                  setOpen(true);
                }}
                onClick={() => {
                  setIsFiltering(false);
                  setOpen(true);
                }}
                onBlur={() => {
                  setTimeout(() => {
                    if (!wrapper.current?.contains(document.activeElement)) {
                      setOpen(false);
                      setIsFiltering(false);
                    }
                  }, 120);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && open) {
                    e.stopPropagation();
                    setOpen(false);
                    setIsFiltering(false);
                  }
                }}
                onChange={(e) => {
                  if (preset && !isEditMode) setValue("machine_id", "", { shouldValidate: true });
                  setValue("job_type", e.target.value, { shouldValidate: true });
                  setIsFiltering(true);
                  setOpen(true);
                }}
              />
              {!isEditMode && (
                <button
                  type="button"
                  className={`ita-quick-type-toggle ${open ? "is-open" : ""}`}
                  aria-label="Toggle job type price list"
                  tabIndex={-1}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setIsFiltering(false);
                    setOpen((prev) => !prev);
                  }}
                >
                  <IconChevronDown size={16} />
                </button>
              )}
            </div>
            {open && !isEditMode && (priceListError || priceListLoading || matches.length > 0) && (
              <ul className="jobOrderModal-comboboxList" role="listbox">
                {priceListError ? (
                  <li className="jobOrderModal-comboboxEmpty">
                    {priceListError}{" "}
                    <button
                      type="button"
                      className="ita-inline-retry"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        dispatch(fetchJobPriceListAsync({ force: true }));
                      }}
                    >
                      Retry
                    </button>
                  </li>
                ) : (
                  <>
                    {priceListLoading && !activePricingItems.length && (
                      <li className="jobOrderModal-comboboxEmpty">
                        Loading price list items...
                      </li>
                    )}
                    {matches.slice(0, 50).map((item) => (
                      <li
                        className={`jobOrderModal-comboboxItem${String(preset?.id) === String(item.id) ? " is-selected" : ""}`}
                        key={item.id}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          applyPreset(item);
                        }}
                        onClick={() => applyPreset(item)}
                        role="option"
                        aria-selected={String(preset?.id) === String(item.id)}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") applyPreset(item);
                        }}
                      >
                        <span className="ita-combobox-name">{item.item_name}</span>
                        <small className="ita-combobox-price">
                          ETB {Number(item.unit_price || 0).toLocaleString()} / {item.unit || "pc"}
                        </small>
                      </li>
                    ))}
                  </>
                )}
              </ul>
            )}
          </div>
        </Field>

        <Field label="Job Category *" htmlFor="ita_service_category">
          <select
            id="ita_service_category"
            className="jobOrderModal-select"
            {...register("service_category")}
          >
            <option value="PRINTING">Print (2nd Floor)</option>
            <option value="GARMENT">Garment (6th Floor)</option>
          </select>
        </Field>

        <Field label="Production Type *" htmlFor="ita_production_type">
          <select
            id="ita_production_type"
            className="jobOrderModal-select"
            value={productionType}
            onChange={(e) => {
              const nextVal = e.target.value;
              setValue("production_type", nextVal, { shouldDirty: true, shouldValidate: true });
              setValue("sample_required", nextVal === "SAMPLE" ? "yes" : "no", { shouldDirty: true });
            }}
          >
            <option value="SAMPLE">Sample</option>
            <option value="MASS_PRODUCTION">Mass production</option>
          </select>
        </Field>

        <Field label="Required Design *" htmlFor="ita_design_required">
          <select
            id="ita_design_required"
            className="jobOrderModal-select"
            {...register("design_required")}
          >
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </Field>
      </div>

      {/* Row 2 (4 columns): Quantity | Unit | Urgency | Job Status */}
      <div className="taza-grid-4">
        <Field label="Quantity *" error={errors.quantity} htmlFor="ita_quantity">
          <input
            id="ita_quantity"
            type="number"
            min="0.01"
            step="any"
            placeholder="e.g. 100 or 4.5"
            className={`jobOrderModal-input ${errors.quantity ? "jobOrderModal-inputError" : ""}`}
            {...register("quantity", { valueAsNumber: true })}
          />
        </Field>

        <Field label="Unit *" error={errors.unit} htmlFor="ita_quick_unit">
          {showCustomUnitInput ? (
            <div className="taza-unit-custom-wrap">
              <input
                id="ita_quick_unit"
                className="jobOrderModal-input"
                placeholder="Enter custom unit..."
                value={currentUnit}
                onChange={(e) => setValue("unit", e.target.value, { shouldDirty: true, shouldValidate: true })}
              />
              <button
                type="button"
                className="taza-unit-reset-btn"
                title="Choose from preset units"
                onClick={() => {
                  setCustomUnitMode(false);
                  setValue("unit", "pcs", { shouldDirty: true, shouldValidate: true });
                }}
              >
                Presets
              </button>
            </div>
          ) : (
            <select
              id="ita_quick_unit"
              className="jobOrderModal-select"
              value={isKnownPreset ? currentUnit.toLowerCase() : "pcs"}
              onChange={(e) => {
                if (e.target.value === "__ADD_NEW__") {
                  setCustomUnitMode(true);
                  setValue("unit", "", { shouldDirty: true });
                } else {
                  setCustomUnitMode(false);
                  setValue("unit", e.target.value, { shouldDirty: true, shouldValidate: true });
                }
              }}
            >
              {PRESET_UNITS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
              <option value="__ADD_NEW__">+ Add New</option>
            </select>
          )}
        </Field>

        <Field label="Urgency *" htmlFor="ita_urgency_level">
          <select
            id="ita_urgency_level"
            className="jobOrderModal-select"
            value={watch("urgency_level") || "normal"}
            onChange={(e) => {
              const nextUrgency = e.target.value;
              setValue("urgency_level", nextUrgency, { shouldDirty: true, shouldValidate: true });
              const priorityMap = {
                normal: "low",
                medium: "medium",
                urgent: "high",
                vurgent: "high",
              };
              setValue("job_priority", priorityMap[nextUrgency] || "medium", { shouldDirty: true });
            }}
          >
            <option value="normal">Normal</option>
            <option value="medium">Medium</option>
            <option value="urgent">Urgent</option>
            <option value="vurgent">VUrgent</option>
          </select>
        </Field>

        <Field label="Job Status" error={errors.job_status} htmlFor="ita_quick_status">
          <select id="ita_quick_status" className="jobOrderModal-select" {...register("job_status")}>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="IN_DESIGN">In Design</option>
            <option value="IN_PRODUCTION">In Production</option>
            <option value="COMPLETED">Completed</option>
            <option value="DELIVERED">Delivered</option>
            <option value="REJECTED">Rejected</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </Field>
      </div>

      {/* Row 3 (3 columns): Size / Dimensions (optional) | Color (optional) | Finishing (optional) */}
      <div className="taza-grid-3">
        <Field label="Size / Dimensions (optional)" htmlFor="ita_size">
          <input
            id="ita_size"
            className="jobOrderModal-input"
            placeholder="e.g. A4, 2x1m, M/L/XL"
            {...register("size")}
          />
        </Field>
        <Field label="Color (optional)" htmlFor="ita_color">
          <input
            id="ita_color"
            className="jobOrderModal-input"
            placeholder="e.g. Full Color, Black"
            {...register("color")}
          />
        </Field>
        <Field label="Finishing (optional)" htmlFor="ita_finish">
          <input
            id="ita_finish"
            className="jobOrderModal-input"
            placeholder="e.g. Matte, Lamination"
            {...register("finish")}
          />
        </Field>
      </div>

      {/* Schedule, Material, Machine & Designer row */}
      <div className="taza-grid-4">
        <Field label="Required Due Date *" error={errors.due_date} htmlFor="ita_due_date">
          <input
            id="ita_due_date"
            type="date"
            className={`jobOrderModal-input ${errors.due_date ? "jobOrderModal-inputError" : ""}`}
            {...register("due_date")}
          />
        </Field>

        <Field label="Order Date" error={errors.start_date} htmlFor="ita_start_date">
          <input
            id="ita_start_date"
            type="date"
            className={`jobOrderModal-input ${errors.start_date ? "jobOrderModal-inputError" : ""}`}
            {...register("start_date")}
          />
        </Field>

        <Field label="Material Source" htmlFor="ita_material_owner">
          <select
            id="ita_material_owner"
            className="jobOrderModal-select"
            disabled={isEditMode}
            {...register("material_owner")}
          >
            {MATERIAL_OWNER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.value === "company" ? "Company Stock (Taza)" : "Customer Supplied"}
              </option>
            ))}
          </select>
        </Field>

        <MachineAssignmentField
          watch={watch}
          setValue={setValue}
          initialMachine={initialMachine}
          error={errors.machine_id}
        />
      </div>

      {designRequired && (
        <div className="taza-designer-assign-row">
          <Field label="Assign Designer (optional)" htmlFor="ita_design_by">
            <select id="ita_design_by" className="jobOrderModal-select" {...register("design_by")}>
              <option value="">Open Design Inbox (any designer)</option>
              {assignableDesigners.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name || person.email}
                </option>
              ))}
            </select>
          </Field>
        </div>
      )}

      <div className="taza-notes-attach-row">
        <Field label="Detailed Specification / Notes (optional)" error={errors.job_description} htmlFor="ita_job_description">
          <textarea
            id="ita_job_description"
            rows={2}
            className="jobOrderModal-input taza-spec-textarea"
            placeholder="Describe print/garment details, client instructions, or sizing notes..."
            {...register("job_description")}
          />
        </Field>

        <div className="taza-attachment-box">
          <span className="jobOrderModal-label">Attachment / Reference File (optional)</span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.pdf,.svg,.ai,.eps,.cdr,.doc,.docx"
            style={{ display: "none" }}
            onChange={handleAttachmentSelect}
          />
          {attachmentName ? (
            <div className="taza-attachment-chip">
              <IconPaperclip size={14} />
              <span title={attachmentName}>{attachmentName}</span>
              <button
                type="button"
                aria-label="Remove attachment"
                onClick={() => {
                  setValue("attachment_name", "", { shouldDirty: true });
                  setValue("attachment_url", "", { shouldDirty: true });
                }}
              >
                <IconX size={13} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="taza-attachment-btn"
              disabled={uploadingFile}
              onClick={() => fileInputRef.current?.click()}
            >
              <IconPaperclip size={15} />
              <span>{uploadingFile ? "Uploading…" : "Attach file (PDF, image, artwork)"}</span>
            </button>
          )}
          {attachmentUrl && <small className="taza-attachment-saved">Uploaded and linked to work order</small>}
        </div>
      </div>

      {/* Live Routing Preview */}
      <div className="taza-routing-preview" aria-live="polite">
        <IconRoute size={16} />
        <div>
          <strong>Floor: {destinationFloor}</strong>
          <span>Route: {routeSteps.join(" → ")}</span>
        </div>
      </div>
    </div>
  );
}
