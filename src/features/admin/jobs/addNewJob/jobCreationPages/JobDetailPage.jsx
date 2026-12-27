import { useState, useEffect, useRef } from "react";
import { FiCalendar, FiClipboard, FiChevronDown } from "react-icons/fi";
import Field, { SelectWrap } from "../components/Field";
import {
  JOB_STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  UNIT_OPTIONS,
} from "../../data/jobAddOptions";
import { toTitleCase } from "../../helper/toTitleCase";
import { selectPricingData } from "@/stateManagement/pricing/pricingSlice";
import { useSelector } from "react-redux";
import "./JobDetailPage.css";

export default function JobDetailPage({
  register,
  errors,
  setValue,
  watch,
  clearErrors,
}) {
  const jobType = watch("job_type");
  const is_edit_mode = watch("is_edit_mode");

  const pricing = useSelector(selectPricingData);
  const incommingUnits = pricing.map((item) => item.unit?.toLowerCase());
  const normalizedUnits = [
    ...new Set([...incommingUnits, ...UNIT_OPTIONS]),
  ].filter(Boolean);

  const [isOpen, setIsOpen] = useState(false);
  const wrapRef = useRef(null);

  // Is the current job_type value a real preset id?
  const matchedPreset = pricing.find((item) => item.id === jobType);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredOptions = pricing.filter((item) =>
    item.item_name?.toLowerCase().includes((matchedPreset ? matchedPreset.item_name : jobType || "").toLowerCase()),
  );

  const applyPreset = (item) => {
    setValue("job_type", item.id, { shouldValidate: true });
    setValue("unit", item.unit?.toLowerCase());
    setValue("unit_price", Number(item.unit_price));
    setValue("vat_enabled", item.default_vat_enabled ? "vat" : "no_vat");
    setValue("material_owner", item.material_owner?.toLowerCase() || "");
    setIsOpen(false);
    if (clearErrors) clearErrors(["job_type"]);
  };

  const handleTyping = (e) => {
    const text = e.target.value;
    setIsOpen(true);

    // Free text becomes the job_type value directly (no separate custom field)
    setValue("job_type", text, { shouldValidate: true });
    if (clearErrors) clearErrors(["job_type"]);
  };

  return (
    <div className="jobOrderModal-stepContent">
      <div className="jobOrderModal-sectionHeading">
        <FiClipboard className="jobOrderModal-sectionIcon" />
        <span>JOB DETAILS</span>
      </div>

      <div className="jobOrderModal-row ita-job-core-row">
        <Field
          label="Job Type"
          error={errors.job_type}
          htmlFor="job_type_combobox"
        >
          <div ref={wrapRef} style={{ position: "relative" }}>
            <div
              className={`jobOrderModal-dateWrap ${
                errors.job_type ? "jobOrderModal-inputError" : ""
              }`}
              style={{ display: "flex", alignItems: "center" }}
            >
              <input
                id="job_type_combobox"
                type="text"
                disabled={is_edit_mode}
                className="jobOrderModal-input"
                placeholder="Select a job type or type a custom name..."
                value={matchedPreset ? matchedPreset.item_name : jobType || ""}
                onChange={handleTyping}
                onFocus={() => setIsOpen(true)}
                autoComplete="off"
                style={{ border: "none", flex: 1 }}
              />
              <FiChevronDown
                className="jobOrderModal-dateIcon"
                onClick={() => !is_edit_mode && setIsOpen((o) => !o)}
                style={{ cursor: is_edit_mode ? "default" : "pointer" }}
              />
            </div>

            {isOpen && !is_edit_mode && (
              <ul className="jobOrderModal-comboboxList">
                {filteredOptions.length > 0 ? (
                  filteredOptions.map((item) => (
                    <li
                      key={item.id}
                      className="jobOrderModal-comboboxItem"
                      onMouseDown={() => applyPreset(item)}
                    >
                      {item.item_name}
                    </li>
                  ))
                ) : (
                  <li className="jobOrderModal-comboboxEmpty">
                    {jobType
                      ? `Use "${jobType}" as a custom job type`
                      : "No matching job types — type to create a custom one"}
                  </li>
                )}
              </ul>
            )}
          </div>
        </Field>

        <div className="ita-field-extra"><Field
          label="Job Priority"
          error={errors.job_priority}
          htmlFor="job_priority"
        >
          <SelectWrap hasError={!!errors.job_priority}>
            <select
              id="job_priority"
              className="jobOrderModal-select"
              {...register("job_priority")}
            >
              {PRIORITY_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {toTitleCase(p)}
                </option>
              ))}
            </select>
          </SelectWrap>
        </Field></div>
      </div>

      {/* Row 2: Quantity & Unit */}
      <div className="jobOrderModal-row">
        <Field label="Quantity" error={errors.quantity} htmlFor="quantity">
          <input
            id="quantity"
            type="number"
            min="0.01"
            step="any"
            className={`jobOrderModal-input ${
              errors.quantity ? "jobOrderModal-inputError" : ""
            }`}
            placeholder="0"
            {...register("quantity", { valueAsNumber: true })}
          />
        </Field>

        <div className="ita-field-extra"><Field label="Unit" error={errors.unit} htmlFor="unit">
          <SelectWrap hasError={!!errors.unit}>
            <select
              id="unit"
              className="jobOrderModal-select"
              // disabled={!isCustomMode && isTemplateSelected} // Disabled when a template is selected
              {...register("unit")}
            >
              <option value="">Select unit</option>
              {normalizedUnits.map((u) => (
                <option key={u} value={u.toLowerCase()}>
                  {toTitleCase(u)}
                </option>
              ))}
            </select>
          </SelectWrap>
        </Field></div>
      </div>

      {/* Row 3: Start Date & Due Date */}
      <div className="jobOrderModal-row ita-advanced-row">
        <Field
          label="Start Date"
          error={errors.start_date}
          htmlFor="start_date"
        >
          <div
            className={`jobOrderModal-dateWrap ${
              errors.start_date ? "jobOrderModal-inputError" : ""
            }`}
          >
            <input
              id="start_date"
              type="date"
              className="jobOrderModal-dateInput"
              {...register("start_date")}
            />
            <FiCalendar className="jobOrderModal-dateIcon" />
          </div>
        </Field>

        <Field label="Due Date" error={errors.due_date} htmlFor="due_date">
          <div
            className={`jobOrderModal-dateWrap ${
              errors.due_date ? "jobOrderModal-inputError" : ""
            }`}
          >
            <input
              id="due_date"
              type="date"
              className="jobOrderModal-dateInput"
              {...register("due_date")}
            />
            <FiCalendar className="jobOrderModal-dateIcon" />
          </div>
        </Field>
      </div>

      {/* Section: Status */}
      <div className="ita-advanced-row"><Field label="Job Status" error={errors.job_status} htmlFor="job_status">
        <SelectWrap hasError={!!errors.job_status}>
          <select
            id="job_status"
            className="jobOrderModal-select"
            {...register("job_status")}
          >
            <option value="">Select job status</option>
            {JOB_STATUS_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {toTitleCase(t)}
              </option>
            ))}
          </select>
        </SelectWrap>
      </Field></div>
    </div>
  );
}
