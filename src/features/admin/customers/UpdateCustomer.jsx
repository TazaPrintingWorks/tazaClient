import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { IconX } from "@tabler/icons-react";
import useModalLock from "../../../component/lockedModal/useModalLock";
import customerService from "../../../services/customerService";
import { useToast } from "../../../hooks/useToast";
import {
  getApiErrorMessage,
  getPhoneMaxLength,
  isValidEthiopianPhone,
  PHONE_VALIDATION_MESSAGE,
  sanitizePhoneInput,
} from "../../../utils/phoneInput";
import {
  ADDIS_ABABA_REGION,
  ADDIS_ABABA_SUBCITY_OPTIONS,
  CUSTOMER_SOURCE_OPTIONS,
  CUSTOMER_STATUS_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  ETHIOPIA_REGION_OPTIONS,
} from "../../../constants/customerOptions";
import {
  buildCustomerPayload,
  DEFAULT_CUSTOMER_FORM,
  mapCustomerToForm,
} from "./customerUiHelpers";
import "../../../styles/FormModal.css";
import "./UpdateCustomer.css";

export default function UpdateCustomer() {
  const { id } = useParams();
  const { lockClassName, overlayProps, containerProps } = useModalLock(true);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState(DEFAULT_CUSTOMER_FORM);

  const closeModal = () => navigate("/customers", { replace: true });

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
      ...(name === "status" ? { is_active: nextValue !== "inactive" } : {}),
      ...(name === "region" && nextValue !== ADDIS_ABABA_REGION
        ? { sub_city: "" }
        : {}),
    }));
  };

  useEffect(() => {
    let mounted = true;

    const loadCustomer = async () => {
      setLoading(true);

      try {
        const response = await customerService.getCustomerById(id);
        const payload = response?.data ?? response;
        if (mounted) setFormData(mapCustomerToForm(payload));
      } catch (error) {
        if (mounted) {
          showToast(
            "error",
            getApiErrorMessage(error, "Failed to load customer."),
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    if (id) {
      loadCustomer();
    }

    return () => {
      mounted = false;
    };
  }, [id, showToast]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSaving(true);

    if (!isValidEthiopianPhone(formData.phone)) {
      showToast("error", PHONE_VALIDATION_MESSAGE);
      setIsSaving(false);
      return;
    }

    try {
      const payload = buildCustomerPayload(formData);
      await customerService.updateCustomer(id, payload);
      showToast("success", "Customer updated successfully.");
      navigate("/customers", { replace: true });
    } catch (error) {
      showToast(
        "error",
        getApiErrorMessage(error, "Failed to update customer."),
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="idme-modal-overlay" role="presentation" {...overlayProps}>
      <div
        className={`idme-modal-container lg ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-customer-title"
        {...containerProps}
      >
        <header className="idme-modal-header">
          <div>
            <h2 className="idme-modal-title" id="edit-customer-title">
              Edit Customer
            </h2>
            <p className="idme-modal-subtitle">Customer Management</p>
          </div>
          <button
            type="button"
            className="idme-modal-close"
            aria-label="Close"
            onClick={closeModal}
          >
            <IconX size={18} />
          </button>
        </header>

        <div className="idme-modal-body">
          <form id="edit-customer-form" className="idme-modal-form" onSubmit={handleSubmit}>
            {loading && (
              <div className="idme-modal-message info">Loading customer...</div>
            )}

            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Customer Number</span>
                <input
                  className="idme-modal-input"
                  name="customer_number"
                  value={formData.customer_number}
                  placeholder="IDM-CUS-000001"
                  disabled
                />
              </label>

              <label className="idme-modal-field">
                <span>Full Name</span>
                <input
                  className="idme-modal-input"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleChange}
                  placeholder="e.g. Abebe Kebede"
                  required
                />
              </label>
            </div>

            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Phone</span>
                <input
                  className="idme-modal-input"
                  type="tel"
                  inputMode="numeric"
                  maxLength={getPhoneMaxLength(formData.phone)}
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="09XXXXXXXX or 2519XXXXXXXX"
                  required
                />
              </label>

              <label className="idme-modal-field">
                <span>Email</span>
                <input
                  className="idme-modal-input"
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="e.g. customer@example.com"
                />
              </label>
            </div>

            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Customer Type</span>
                <select
                  className="idme-modal-select"
                  name="customer_type"
                  value={formData.customer_type}
                  onChange={handleChange}
                >
                  {CUSTOMER_TYPE_OPTIONS.filter((option) => option.value).map(
                    (option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ),
                  )}
                </select>
              </label>

              {formData.customer_type === "direct" ? (
                <label className="idme-modal-field">
                  <span>Customer Source</span>
                  <select
                    className="idme-modal-select"
                    name="customer_source"
                    value={formData.customer_source}
                    onChange={handleChange}
                  >
                    <option value="">Select source (optional)</option>
                    {CUSTOMER_SOURCE_OPTIONS.filter(
                      (option) => option.value,
                    ).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="idme-modal-field">
                  <span>Advert Company Name</span>
                  <input
                    className="idme-modal-input"
                    name="advert_company_name"
                    value={formData.advert_company_name}
                    onChange={handleChange}
                    placeholder="Enter the advert company name"
                  />
                </label>
              )}
            </div>

            <div className="idme-modal-row">
              <label className="idme-modal-field full">
                <span>
                  Referrer Name{" "}
                  {formData.customer_type === "advert"
                    ? "(contact person at the advert company)"
                    : "(who referred them, if any)"}
                </span>
                <input
                  className="idme-modal-input"
                  name="referrer_name"
                  value={formData.referrer_name}
                  onChange={handleChange}
                  placeholder="Optional"
                />
              </label>
            </div>

            <div className="idme-modal-row three">
              <label className="idme-modal-field">
                <span>Region</span>
                <select
                  className="idme-modal-select"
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
              </label>

              <label className="idme-modal-field">
                <span>City</span>
                <input
                  className="idme-modal-input"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder="Addis Ababa (optional)"
                />
              </label>

              <label className="idme-modal-field">
                <span>Sub City</span>
                {formData.region === ADDIS_ABABA_REGION ? (
                  <select
                    className="idme-modal-select"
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
                ) : (
                  <input
                    className="idme-modal-input"
                    name="sub_city"
                    value={formData.sub_city}
                    onChange={handleChange}
                    placeholder="Sub city (optional)"
                  />
                )}
              </label>
            </div>

            <div className="idme-modal-row three">
              <label className="idme-modal-field">
                <span>Woreda</span>
                <input
                  className="idme-modal-input"
                  name="woreda"
                  value={formData.woreda}
                  onChange={handleChange}
                  placeholder="Woreda"
                />
              </label>

              <label className="idme-modal-field">
                <span>Kebele</span>
                <input
                  className="idme-modal-input"
                  name="kebele"
                  value={formData.kebele}
                  onChange={handleChange}
                  placeholder="Kebele"
                />
              </label>

              <label className="idme-modal-field">
                <span>Status</span>
                <select
                  className="idme-modal-select"
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                >
                  {CUSTOMER_STATUS_OPTIONS.filter((option) => option.value).map(
                    (option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ),
                  )}
                </select>
              </label>
            </div>

            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Created By</span>
                <input
                  className="idme-modal-input"
                  name="created_by"
                  value={formData.created_by}
                  disabled
                  readOnly
                />
              </label>

              <label className="idme-modal-field">
                <span>Address Note</span>
                <input
                  className="idme-modal-input"
                  name="address_note"
                  value={formData.address_note}
                  onChange={handleChange}
                  placeholder="Landmark or delivery note"
                />
              </label>
            </div>

            <footer className="idme-modal-actions">
              <button
                type="button"
                className="idme-modal-btn-secondary"
                onClick={closeModal}
                disabled={isSaving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="idme-modal-btn-primary"
                disabled={isSaving || loading}
              >
                {isSaving ? "Updating..." : "Save Changes"}
              </button>
            </footer>
          </form>
        </div>
      </div>
    </div>
  );
}
