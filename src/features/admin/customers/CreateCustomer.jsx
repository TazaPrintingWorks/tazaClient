import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useToast } from "../../../hooks/useToast";
import {
  ADDIS_ABABA_REGION,
  ADDIS_ABABA_SUBCITY_OPTIONS,
  CUSTOMER_SOURCE_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  EMPTY_CUSTOMER_FORM,
  ETHIOPIA_REGION_OPTIONS,
  normalizeCustomerPayload,
} from "../../../constants/customerOptions";
import customerService from "../../../stateManagement/customers/customerService";
import {
  getApiErrorMessage,
  notifyError,
  notifySuccess,
} from "./customerToast";
import {
  isValidEthiopianPhone,
  PHONE_VALIDATION_MESSAGE,
  sanitizePhoneInput,
} from "../../../utils/phoneInput";

const CreateCustomer = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [formData, setFormData] = useState(EMPTY_CUSTOMER_FORM);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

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

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!formData.full_name?.trim()) nextErrors.full_name = "Full Name is required";
    if (!isValidEthiopianPhone(formData.phone)) nextErrors.phone = PHONE_VALIDATION_MESSAGE;
    if (!formData.customer_type) nextErrors.customer_type = "Customer Type is required";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      notifyError(toast, Object.values(nextErrors)[0]);
      return;
    }

    try {
      setLoading(true);
      await customerService.createCustomer(normalizeCustomerPayload(formData));

      notifySuccess(toast, "Customer created successfully");
      navigate("/customers");
    } catch (error) {
      const msg = getApiErrorMessage(error, "Failed to create customer");
      const lower = String(msg).toLowerCase();
      const fieldErrors = {};
      if (lower.includes("phone")) fieldErrors.phone = msg;
      if (lower.includes("email")) fieldErrors.email = msg;
      if (lower.includes("full_name")) fieldErrors.full_name = msg;
      if (Object.keys(fieldErrors).length) setErrors((prev) => ({ ...prev, ...fieldErrors }));
      notifyError(toast, msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-customer-page">
      <div className="create-customer-header">
        <h1>Create Customer</h1>
        <p>
          Customers <span>›</span> Create Customer
        </p>
      </div>

      <form className="create-customer-card" onSubmit={handleSubmit}>
        <h2>Customer Information</h2>

        <div className="create-customer-form-grid">
          <div className="create-customer-form-field">
            <label>Full Name</label>
            <input
              type="text"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              placeholder="Enter customer name"
              required
            />
            {errors.full_name && <span className="error-message">{errors.full_name}</span>}
          </div>

          <div className="create-customer-form-field">
            <label>Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter email"
            />
            {errors.email && <span className="error-message">{errors.email}</span>}
          </div>

          <div className="create-customer-form-field">
            <label>Phone</label>
            <input
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="0911223344"
              required
            />
            {errors.phone && <span className="error-message">{errors.phone}</span>}
          </div>

          <div className="create-customer-form-field">
            <label>Customer Type</label>
            <select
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
            {errors.customer_type && <span className="error-message">{errors.customer_type}</span>}
          </div>

          {formData.customer_type === "direct" && (
            <div className="create-customer-form-field">
              <label>Customer Source</label>
              <select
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
          )}

          {formData.customer_type === "advert" && (
            <div className="create-customer-form-field">
              <label>Advert Company Name</label>
              <input
                type="text"
                name="advert_company_name"
                value={formData.advert_company_name}
                onChange={handleChange}
                placeholder="Enter the advert company name (optional)"
              />
            </div>
          )}

          <div className="create-customer-form-field">
            <label>
              Referrer Name{" "}
              {formData.customer_type === "advert"
                ? "(contact person at the advert company)"
                : "(who referred them, if any)"}
            </label>
            <input
              type="text"
              name="referrer_name"
              value={formData.referrer_name}
              onChange={handleChange}
              placeholder="Optional"
            />
          </div>

          <div className="create-customer-form-field">
            <label>Region</label>
            <select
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

          <div className="create-customer-form-field">
            <label>City</label>
            <input
              type="text"
              name="city"
              value={formData.city}
              onChange={handleChange}
              placeholder="Addis Ababa (optional)"
            />
          </div>

          {formData.region === ADDIS_ABABA_REGION && (
            <div className="create-customer-form-field">
              <label>Sub City</label>
              <select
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

          <div className="create-customer-form-field">
            <label>Woreda</label>
            <input
              type="text"
              name="woreda"
              value={formData.woreda}
              onChange={handleChange}
              placeholder="05"
            />
          </div>

          <div className="create-customer-form-field">
            <label>Kebele</label>
            <input
              type="text"
              name="kebele"
              value={formData.kebele}
              onChange={handleChange}
              placeholder="12"
            />
          </div>

          <div className="create-customer-form-field create-customer-full-width">
            <label>Address Note</label>
            <input
              type="text"
              name="address_note"
              value={formData.address_note}
              onChange={handleChange}
              placeholder="Near Friendship Building"
            />
          </div>
        </div>

        <div className="create-customer-actions">
          <button
            type="button"
            className="create-customer-cancel-btn"
            onClick={() => navigate("/customers")}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="create-customer-save-btn"
            disabled={loading}
          >
            {loading ? "Saving..." : "Save Customer"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateCustomer;
