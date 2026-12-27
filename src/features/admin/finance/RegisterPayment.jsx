import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { IconX } from "@tabler/icons-react";
import useModalLock from "../../../component/lockedModal/useModalLock";
import pricingPaymentService from "../../../services/pricingPaymentService";
import { useToast } from "../../../hooks/useToast";
import { getApiErrorMessage } from "../../../utils/phoneInput";
import {
  getPricingCustomer,
  getPricingJobNumber,
  money,
  toNumber,
} from "./financeUtils";
import { formatPaymentMethodLabel } from "../../../utils/financeCatalog";
import "../../../styles/FormModal.css";
import "./Finance.css";

const methods = [
  "cash",
  "cbe",
  "boa",
  "coop",
  "telebirr",
  "bank_transfer",
  "cheque",
  "other",
];

export default function RegisterPayment() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { lockClassName, overlayProps, containerProps } = useModalLock(true);
  const [searchParams] = useSearchParams();
  const [pricing, setPricing] = useState([]);
  const [paymentAccounts, setPaymentAccounts] = useState([]);
  const [form, setForm] = useState({
    pricing_id: searchParams.get("pricingId") || "",
    amount: "",
    payment_method: "cash",
    payment_account_id: "",
    reference_number: "",
    payment_date: "",
    note: "",
  });

  useEffect(() => {
    Promise.all([
      pricingPaymentService.getPricing({ limit: 100 }),
      pricingPaymentService
        .getPaymentAccounts({ active_only: true })
        .catch(() => []),
    ])
      .then(([pricingRows, accounts]) => {
        setPricing(pricingRows);
        setPaymentAccounts(Array.isArray(accounts) ? accounts : []);
      })
      .catch((error) => {
        console.error(error);
        showToast("error", "Could not load pricing records.");
      });
  }, [showToast]);

  const selected = useMemo(
    () => pricing.find((item) => item.id === form.pricing_id),
    [form.pricing_id, pricing],
  );
  const remaining = toNumber(selected?.remaining_amount);
  const filteredPaymentAccounts = useMemo(() => {
    const requiredScope = selected?.vat_enabled ? "VAT" : "NON_VAT";
    return paymentAccounts.filter((account) => {
      if (account.active === false) return false;
      const scope = String(
        account.account_scope || account.accountScope || "BOTH",
      ).toUpperCase();
      const method = String(account.method || "").toLowerCase();
      return (
        [requiredScope, "BOTH"].includes(scope) &&
        method === String(form.payment_method || "").toLowerCase()
      );
    });
  }, [form.payment_method, paymentAccounts, selected?.vat_enabled]);

  const update = (field, value) =>
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      // SRS implementation note for the team:
      // Account and method are linked. Choosing an account auto-selects its method;
      // changing the method clears the old account so VAT/Non-VAT filtering stays clean.
      if (field === "payment_method") next.payment_account_id = "";
      if (field === "payment_account_id") {
        const account = paymentAccounts.find(
          (item) => String(item.id) === String(value),
        );
        if (account?.method)
          next.payment_method = String(account.method).toLowerCase();
      }
      if (field === "pricing_id") next.payment_account_id = "";
      return next;
    });

  const closeModal = () => navigate("/payment-pricing?tab=pricing-payment", { replace: true });

  const submit = async (event) => {
    event.preventDefault();
    const amount = toNumber(form.amount);
    if (!form.pricing_id)
      return showToast("error", "Select a pricing/invoice record first.");
    if (amount <= 0)
      return showToast("error", "Payment amount must be greater than zero.");
    if (amount > remaining)
      return showToast(
        "error",
        "Payment amount cannot exceed remaining amount.",
      );
    if (form.payment_method !== "cash" && !form.payment_account_id)
      return showToast(
        "error",
        "Select a payment account for non-cash payments.",
      );

    try {
      await pricingPaymentService.receivePayment({
        pricing_id: form.pricing_id,
        amount,
        payment_method: form.payment_method,
        payment_account_id: form.payment_account_id || null,
        reference_number: form.reference_number || null,
        payment_date: form.payment_date || null,
        note: form.note || null,
      });
      const refreshed = await pricingPaymentService.getPricing({ limit: 100 });
      setPricing(refreshed);
      setForm((prev) => ({
        ...prev,
        amount: "",
        reference_number: "",
        note: "",
      }));
      showToast(
        "success",
        "Payment registered successfully. Payment status was updated automatically by backend.",
      );
    } catch (error) {
      console.error(error);
      showToast(
        "error",
        getApiErrorMessage(error, "Payment registration failed."),
      );
    }
  };

  return (
    <div className="idme-modal-overlay" role="presentation" {...overlayProps}>
      <form
        className={`idme-modal-container lg ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-payment-title"
        onSubmit={submit}
        {...containerProps}
      >
        <header className="idme-modal-header">
          <div>
            <h2 className="idme-modal-title" id="register-payment-title">
              Register Payment
            </h2>
            <p className="idme-modal-subtitle">Finance Management</p>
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
          <div className="idme-modal-form">
            <section className="idme-modal-section">
              <h3 className="idme-modal-section-title">Payment Information</h3>
              <div className="idme-modal-row">
                <label className="idme-modal-field">
                  <span>Job Number</span>
                  <select
                    className="idme-modal-select"
                    value={form.pricing_id}
                    onChange={(e) => update("pricing_id", e.target.value)}
                  >
                    <option value="">Select job/pricing</option>
                    {pricing.map((record) => (
                      <option key={record.id} value={record.id}>
                        {getPricingJobNumber(record)} —{" "}
                        {getPricingCustomer(record)} — Remaining{" "}
                        {money(record.remaining_amount)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="idme-modal-field">
                  <span>Customer</span>
                  <input
                    className="idme-modal-input"
                    readOnly
                    value={selected ? getPricingCustomer(selected) : ""}
                  />
                </label>
              </div>

              <div className="idme-modal-row three">
                <label className="idme-modal-field">
                  <span>Grand Total</span>
                  <input
                    className="idme-modal-input"
                    readOnly
                    value={selected ? money(selected.total_amount) : ""}
                  />
                </label>
                <label className="idme-modal-field">
                  <span>Already Paid</span>
                  <input
                    className="idme-modal-input"
                    readOnly
                    value={selected ? money(selected.paid_amount) : ""}
                  />
                </label>
                <label className="idme-modal-field">
                  <span>Remaining Amount</span>
                  <input
                    className="idme-modal-input"
                    readOnly
                    value={selected ? money(selected.remaining_amount) : ""}
                  />
                </label>
              </div>

              <div className="idme-modal-row three">
                <label className="idme-modal-field">
                  <span>Payment Amount</span>
                  <input
                    className="idme-modal-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => update("amount", e.target.value)}
                  />
                </label>
                <label className="idme-modal-field">
                  <span>Payment Method</span>
                  <select
                    className="idme-modal-select"
                    value={form.payment_method}
                    onChange={(e) => update("payment_method", e.target.value)}
                  >
                    {methods.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="idme-modal-field">
                  <span>Payment Date</span>
                  <input
                    className="idme-modal-input"
                    type="datetime-local"
                    value={form.payment_date}
                    onChange={(e) => update("payment_date", e.target.value)}
                  />
                </label>
              </div>

              <div className="idme-modal-row">
                <label className="idme-modal-field">
                  <span>Payment Account</span>
                  <select
                    className="idme-modal-select"
                    value={form.payment_account_id}
                    onChange={(e) =>
                      update("payment_account_id", e.target.value)
                    }
                  >
                    <option value="">Select account</option>
                    {filteredPaymentAccounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {formatPaymentMethodLabel(account)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="idme-modal-field">
                  <span>VAT Type</span>
                  <input
                    className="idme-modal-input"
                    readOnly
                    value={
                      selected ? (selected.vat_enabled ? "VAT" : "Non-VAT") : ""
                    }
                  />
                </label>
              </div>

              <div className="idme-modal-row">
                <label className="idme-modal-field">
                  <span>Payment Reference</span>
                  <input
                    className="idme-modal-input"
                    value={form.reference_number}
                    onChange={(e) => update("reference_number", e.target.value)}
                    placeholder="Reference number"
                  />
                </label>
                <label className="idme-modal-field">
                  <span>Received By</span>
                  <input
                    className="idme-modal-input"
                    readOnly
                    value="Current logged-in user"
                  />
                </label>
              </div>

              <label className="idme-modal-field">
                <span>Note</span>
                <textarea
                  className="idme-modal-textarea"
                  value={form.note}
                  onChange={(e) => update("note", e.target.value)}
                  placeholder="Payment note"
                />
              </label>
            </section>

            <footer className="idme-modal-actions">
              <Link className="idme-modal-btn-secondary" to="/payment-pricing?tab=pricing-payment">
                Cancel
              </Link>
              <button className="idme-modal-btn-primary" type="submit">
                Register Payment
              </button>
            </footer>
          </div>
        </div>
      </form>
    </div>
  );
}
