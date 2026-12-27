// CustomerFormModal.jsx
//
// TEAM NOTE : pulled Add Customer out of its own routed page
// (/customers/create) into a modal, same pattern as UserFormModal — Users
// and Machines both add records without leaving the list page, Customer
// was the odd one out. Edit already worked this way (UpdateCustomer.jsx),
// so this just makes Add consistent with it. Backend call/payload shape is
// unchanged — only where the form renders changed.
import { useState } from "react";
import { IconX } from "@tabler/icons-react";
import useModalLock from "../../../component/lockedModal/useModalLock";
import customerService from "../../../services/customerService";
import { useToast } from "../../../hooks/useToast";
import { getApiErrorMessage } from "../../../utils/phoneInput";
import {
  ADDIS_ABABA_REGION,
  ADDIS_ABABA_SUBCITY_OPTIONS,
  CUSTOMER_SOURCE_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  EMPTY_CUSTOMER_FORM,
  ETHIOPIA_REGION_OPTIONS,
  normalizeCustomerPayload,
} from "../../../constants/customerOptions";
import "./CustomerFormModal.css";
import {
  getPhoneMaxLength,
  isValidEthiopianPhone,
  PHONE_VALIDATION_MESSAGE,
  sanitizePhoneInput,
} from "../../../utils/phoneInput";

export default function CustomerFormModal({ isOpen, onClose, onCreated }) {
  const { showToast } = useToast();
  const [formData, setFormData] = useState(EMPTY_CUSTOMER_FORM);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const { lockClassName, overlayProps, containerProps } = useModalLock(isOpen);

  if (!isOpen) return null;

  //   const handleChange = (event) => {
  //     const { name, value } = event.target;
  //     setFormData((previous) => ({
  //       ...previous,
  //       [name]: value,
  //       ...(name === "customer_type" && value === "direct"
  //         ? { advert_company_name: "" }
  //         : {}),
  //       ...(name === "customer_type" && value === "advert"
  //         ? { customer_source: "" }
  //         : {}),
  //       ...(name === "region" && value !== ADDIS_ABABA_REGION
  //         ? { sub_city: "" }
  //         : {}),
  //     }));
  //   };

  const handleChange = (event) => {
    const { name, value } = event.target;
    const nextValue = name === "phone" ? sanitizePhoneInput(value) : value;

    setFormData((previous) => ({
      ...previous,
      [name]: nextValue,
      ...(name === "customer_type" && nextValue === "direct"
        ? { advert_company_name: "" }
        : {}),
      ...(name === "customer_type" && nextValue === "advert"
        ? { customer_source: "" }
        : {}),
      ...(name === "region" && nextValue !== ADDIS_ABABA_REGION
        ? { sub_city: "" }
        : {}),
    }));
    setErrors((previous) => ({ ...previous, [name]: undefined }));
  };

  const handleClose = () => {
    setFormData(EMPTY_CUSTOMER_FORM);
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {}; // inline error to shown where the exact error happened
    if (!isValidEthiopianPhone(formData.phone)) {
      nextErrors.phone = PHONE_VALIDATION_MESSAGE;
    }
    if (!formData.full_name?.trim()) nextErrors.full_name = "Full Name is required";
    if (!formData.customer_type) nextErrors.customer_type = "Customer Type is required";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    try {
      setLoading(true);
      await customerService.createCustomer(normalizeCustomerPayload(formData));
      showToast("success", "Customer created successfully");
      setFormData(EMPTY_CUSTOMER_FORM);
      setErrors({});
      onCreated?.();
      onClose();
    } catch (error) {
      const msg = getApiErrorMessage(error, "Failed to create customer");
      const lower = String(msg).toLowerCase();
      const fieldErrors = {};
      if (lower.includes("phone")) fieldErrors.phone = msg;
      if (lower.includes("email")) fieldErrors.email = msg;
      if (lower.includes("full_name") || lower.includes("name")) fieldErrors.full_name = msg;
      if (lower.includes("customer_type")) fieldErrors.customer_type = msg;
      if (Object.keys(fieldErrors).length) setErrors((prev) => ({ ...prev, ...fieldErrors }));
      showToast("error", msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="cfm-overlay" role="presentation" {...overlayProps}>
      <div
        className={`cfm-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <div className="cfm-header">
          <h2 className="cfm-title">Add New Customer</h2>
          <button className="cfm-close" type="button" onClick={handleClose}>
            <IconX size={18} />
          </button>
        </div>

        <form className="cfm-form" onSubmit={handleSubmit} noValidate>
          <div className="cfm-row">
            <div className="cfm-group">
              <label className="cfm-label">Full Name</label>
              <input
                className={`cfm-input ${errors.full_name ? "cfm-input--error" : ""}`}
                name="full_name"
                value={formData.full_name}
                onChange={handleChange}
                placeholder="Enter customer name"
                required
              />
              {errors.full_name && <span className="cfm-error">{errors.full_name}</span>}
            </div>
            {/* phone with validation and include inline error */}
            <div className="cfm-group">
              <label className="cfm-label">Phone</label>
              <input
                className={`cfm-input ${errors.phone ? "cfm-input--error" : ""}`}
                type="tel"
                inputMode="numeric"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                maxLength={getPhoneMaxLength(formData.phone)}
                placeholder="09XXXXXXXX or +2519XXXXXXXX"
                required
              />
              {errors.phone && (
                <span className="cfm-error">{errors.phone}</span>
              )}
            </div>
          </div>

          <div className="cfm-row">
            <div className="cfm-group">
              <label className="cfm-label">Email</label>
              <input
                className="cfm-input"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Enter email"
              />
            </div>
            <div className="cfm-group">
              <label className="cfm-label">Customer Type</label>
              <select
                className="cfm-select"
                name="customer_type"
                value={formData.customer_type}
                onChange={handleChange}
                required
              >
                {CUSTOMER_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {formData.customer_type === "direct" ? (
            <div className="cfm-group">
              <label className="cfm-label">Customer Source</label>
              <select
                className="cfm-select"
                name="customer_source"
                value={formData.customer_source}
                onChange={handleChange}
              >
                <option value="">Select source (optional)</option>
                {CUSTOMER_SOURCE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="cfm-group">
              <label className="cfm-label">Advert Company Name</label>
              {/* the same with phone number  */}
              <input
                className={`cfm-input ${errors.advert_company_name ? "cfm-input--error" : ""}`}
                name="advert_company_name"
                value={formData.advert_company_name}
                onChange={handleChange}
                placeholder="Enter the advert company name (optional)"
              />
              {errors.advert_company_name && (
                <span className="cfm-error">{errors.advert_company_name}</span>
              )}
            </div>
          )}

          <div className="cfm-group">
            <label className="cfm-label">
              Referrer Name{" "}
              {formData.customer_type === "advert"
                ? "(contact person)"
                : "(who referred them)"}
            </label>
            <input
              className="cfm-input"
              name="referrer_name"
              value={formData.referrer_name}
              onChange={handleChange}
              placeholder="Optional"
            />
          </div>

          <div className="cfm-row">
            <div className="cfm-group">
              <label className="cfm-label">Region</label>
              <select
                className="cfm-select"
                name="region"
                value={formData.region}
                onChange={handleChange}
              >
                <option value="">Select region</option>
                {ETHIOPIA_REGION_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="cfm-group">
              <label className="cfm-label">City</label>
              <input
                className="cfm-input"
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="Addis Ababa (optional)"
              />
            </div>
          </div>

          {formData.region === ADDIS_ABABA_REGION && (
            <div className="cfm-group">
              <label className="cfm-label">Sub City</label>
              <select
                className="cfm-select"
                name="sub_city"
                value={formData.sub_city}
                onChange={handleChange}
              >
                <option value="">Select sub city</option>
                {ADDIS_ABABA_SUBCITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="cfm-row">
            <div className="cfm-group">
              <label className="cfm-label">Woreda</label>
              <input
                className="cfm-input"
                name="woreda"
                value={formData.woreda}
                onChange={handleChange}
                placeholder="05"
              />
            </div>
            <div className="cfm-group">
              <label className="cfm-label">Kebele</label>
              <input
                className="cfm-input"
                name="kebele"
                value={formData.kebele}
                onChange={handleChange}
                placeholder="12"
              />
            </div>
          </div>

          <div className="cfm-group">
            <label className="cfm-label">Address Note</label>
            <input
              className="cfm-input"
              name="address_note"
              value={formData.address_note}
              onChange={handleChange}
              placeholder="Near Friendship Building"
            />
          </div>

          <div className="cfm-footer">
            <button
              type="button"
              className="cfm-btn-cancel"
              onClick={handleClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button type="submit" className="cfm-btn-submit" disabled={loading}>
              {loading ? "Saving..." : "Save Customer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
