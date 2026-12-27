import { useEffect, useMemo, useState } from "react";
import axiosInstance from "@/api/axiosInstance";
import Field from "../components/Field";

const formatETB = (v) =>
  `ETB ${Number(v || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

let cachedPaymentAccounts = null;

export default function QuickFinanceFields({
  register,
  watch,
  setValue,
  errors,
  batchSummary = { queuedCount: 0, queuedSubtotal: 0, queuedVat: 0, queuedTotal: 0, totalJobsCount: 1 },
}) {
  const [accounts, setAccounts] = useState(cachedPaymentAccounts || []);
  const [accountsError, setAccountsError] = useState("");
  const [manualAccountMode, setManualAccountMode] = useState(false);

  const selectedStatus = String(watch("payment_status") || "").toUpperCase();
  const method = String(watch("payment_method") || "").toLowerCase();
  const quantity = Number(watch("quantity") || 0);
  const price = Number(watch("unit_price") || 0);
  const vatRatePct = Number(watch("vat_rate") ?? 15);
  const rawWithholdRatePct = Number(watch("withholding_rate") ?? 0);

  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
  const lineSubtotal = Math.round(safeQty * safePrice * 100) / 100;
  const safeVatPct = [0, 10, 15, 20].includes(vatRatePct) ? vatRatePct : 15;
  const lineVat = Math.round(lineSubtotal * (safeVatPct / 100) * 100) / 100;

  const withholdEligible = lineSubtotal >= 10000;
  const activeWithholdPct =
    withholdEligible && [2, 3].includes(rawWithholdRatePct) ? rawWithholdRatePct : 0;
  const lineWithholding = withholdEligible
    ? Math.round(lineSubtotal * (activeWithholdPct / 100) * 100) / 100
    : 0;
  const lineTotal = Math.max(
    0,
    Math.round((lineSubtotal + lineVat - lineWithholding) * 100) / 100,
  );

  const isMultiJob = Number(batchSummary?.queuedCount || 0) > 0;
  const orderTotal = Math.round(((batchSummary?.queuedTotal || 0) + lineTotal) * 100) / 100;
  const total = orderTotal;

  const rawPaidInput = Number(watch("paid_amount") ?? 0);
  const depositedAmount =
    selectedStatus === "PAID"
      ? total
      : selectedStatus === "PARTIAL" && Number.isFinite(rawPaidInput) && rawPaidInput > 0
        ? Math.round(rawPaidInput * 100) / 100
        : 0;

  const remaining = Math.max(0, Math.round((total - depositedAmount) * 100) / 100);
  const hasPayment = selectedStatus === "PAID" || selectedStatus === "PARTIAL";
  const isPartial = selectedStatus === "PARTIAL";
  const isDeferred = selectedStatus === "UNPAID" || selectedStatus === "CREDIT";

  const selectedAccountId = watch("payment_account_id") || "";
  const manualBankAccount = watch("manual_bank_account") || "";
  const effectiveManualMode = manualAccountMode || Boolean(manualBankAccount && !selectedAccountId);

  // Reset withholding automatically whenever subtotal drops below ETB 10,000
  useEffect(() => {
    if (!withholdEligible && rawWithholdRatePct !== 0) {
      setValue("withholding_rate", "0", { shouldValidate: false });
    }
  }, [withholdEligible, rawWithholdRatePct, setValue]);

  // Keep vat_enabled flag synced with selected VAT percentage
  useEffect(() => {
    const expectedFlag = safeVatPct > 0 ? "vat" : "no_vat";
    if (watch("vat_enabled") !== expectedFlag) {
      setValue("vat_enabled", expectedFlag, { shouldValidate: false });
    }
  }, [safeVatPct, setValue, watch]);

  // Sync calculated paid_amount cleanly whenever PAID/UNPAID/CREDIT or total changes
  useEffect(() => {
    if (selectedStatus === "PAID") {
      if (Number(watch("paid_amount")) !== total) {
        setValue("paid_amount", total, { shouldValidate: false });
      }
      if (watch("expected_payment_date")) {
        setValue("expected_payment_date", "");
      }
    } else if (isDeferred || selectedStatus === "") {
      if (Number(watch("paid_amount") || 0) !== 0) {
        setValue("paid_amount", 0, { shouldValidate: false });
      }
      if (watch("payment_method")) setValue("payment_method", "");
      if (watch("payment_account_id")) setValue("payment_account_id", "");
      if (watch("payment_reference")) setValue("payment_reference", "");
      if (watch("manual_bank_account")) setValue("manual_bank_account", "");
    }
  }, [selectedStatus, isDeferred, total, setValue, watch]);

  useEffect(() => {
    if (!hasPayment || !["transfer", "cheque"].includes(method)) return undefined;
    let active = true;
    axiosInstance
      .get("/pricing-payments/payment-accounts", { params: { active_only: true } })
      .then((r) => {
        const list = Array.isArray(r.data) ? r.data : r.data?.items || [];
        cachedPaymentAccounts = list;
        if (active) {
          setAccountsError("");
          setAccounts(list);
        }
      })
      .catch((err) => {
        if (active) setAccountsError(err?.userMessage || "Could not load payment accounts.");
      });
    return () => {
      active = false;
    };
  }, [hasPayment, method]);

  const selectableAccounts = useMemo(() => {
    const list = accounts.length ? accounts : cachedPaymentAccounts || [];
    return list.filter((a) => {
      if (a.active === false) return false;
      const m = String(a.method || "").toLowerCase();
      const hasBankDetails = Boolean(
        String(a.bank_name || "").trim() || String(a.account_number || "").trim(),
      );
      if (method === "transfer") {
        return m === "transfer" || m === "bank_transfer" || hasBankDetails;
      }
      if (method === "cheque") {
        return ["cheque", "transfer", "bank_transfer"].includes(m) || hasBankDetails;
      }
      return false;
    });
  }, [accounts, method]);

  useEffect(() => {
    if (!hasPayment || !["transfer", "cheque"].includes(method)) return;
    if (effectiveManualMode || selectedAccountId || !selectableAccounts.length) return;
    const preferred =
      selectableAccounts.find((a) => a.is_default) ||
      (selectableAccounts.length === 1 ? selectableAccounts[0] : null);
    if (preferred?.id) {
      setValue("payment_account_id", preferred.id, { shouldValidate: true });
    }
  }, [hasPayment, method, effectiveManualMode, selectedAccountId, selectableAccounts, setValue]);

  const handleStatusChange = (e) => {
    const nextStatus = e.target.value;
    setValue("payment_status", nextStatus, { shouldValidate: true });
    if (nextStatus === "PAID") {
      setValue("paid_amount", total, { shouldValidate: true });
      setValue("expected_payment_date", "");
    } else if (nextStatus === "PARTIAL") {
      const currentPaid = Number(watch("paid_amount") || 0);
      if (currentPaid >= total || currentPaid <= 0) {
        setValue("paid_amount", "", { shouldValidate: false });
      }
    } else {
      setValue("paid_amount", 0, { shouldValidate: false });
      setValue("payment_method", "");
      setValue("payment_account_id", "");
      setValue("payment_reference", "");
      setValue("manual_bank_account", "");
    }
  };

  return (
    <div className="ita-quick-finance-fields">
      <div className="jobOrderModal-sectionHeading">
        <span>PRICING AND PAYMENT</span>
      </div>

      {/* Row 1 (4 columns): Unit Price | VAT | Withhold | Total Price (Auto) */}
      <div className="taza-grid-4">
        <Field label="Unit Price (ETB) *" error={errors.unit_price} htmlFor="ita_unit_price">
          <input
            id="ita_unit_price"
            className={`jobOrderModal-input ${errors.unit_price ? "jobOrderModal-inputError" : ""}`}
            type="number"
            min="0.01"
            step="0.01"
            placeholder="0.00"
            {...register("unit_price", { valueAsNumber: true })}
          />
        </Field>

        <Field label="VAT *" htmlFor="ita_vat_rate">
          <select
            id="ita_vat_rate"
            className="jobOrderModal-select"
            value={String(safeVatPct)}
            onChange={(e) => {
              const val = e.target.value;
              setValue("vat_rate", val, { shouldDirty: true, shouldValidate: true });
              setValue("vat_enabled", val === "0" ? "no_vat" : "vat", { shouldDirty: false });
            }}
          >
            <option value="15">VAT 15%</option>
            <option value="10">VAT 10%</option>
            <option value="20">VAT 20%</option>
            <option value="0">No VAT</option>
          </select>
        </Field>

        <Field label="Withhold" htmlFor="ita_withholding_rate">
          <select
            id="ita_withholding_rate"
            className="jobOrderModal-select"
            disabled={!withholdEligible}
            value={withholdEligible ? String(activeWithholdPct) : "0"}
            onChange={(e) =>
              setValue("withholding_rate", e.target.value, { shouldDirty: true, shouldValidate: true })
            }
          >
            <option value="0">
              {withholdEligible ? "No Withhold" : "No Withhold (Subtotal < 10,000)"}
            </option>
            {withholdEligible && <option value="2">Withhold 2%</option>}
            {withholdEligible && <option value="3">Withhold 3%</option>}
          </select>
        </Field>

        <Field label={isMultiJob ? "Active Job Total (Auto)" : "Total Price (Auto)"} htmlFor="ita_total_price">
          <output id="ita_total_price" className="jobOrderModal-input jobOrderModal-inputReadOnly ita-money-output">
            {formatETB(lineTotal)}
          </output>
        </Field>
      </div>

      {/* Live calculation breakdown strip */}
      <div className="taza-pricing-breakdown">
        <span>Subtotal (Before VAT): <strong>{formatETB(lineSubtotal)}</strong></span>
        <span>VAT ({safeVatPct}%): <strong>+{formatETB(lineVat)}</strong></span>
        <span>
          Withhold ({activeWithholdPct}%):{" "}
          <strong>{lineWithholding > 0 ? `-${formatETB(lineWithholding)}` : formatETB(0)}</strong>
        </span>
      </div>

      {isMultiJob && (
        <div className="ita-batch-total-banner">
          <span>Combined Order Total ({batchSummary.totalJobsCount} Jobs)</span>
          <strong>{formatETB(orderTotal)}</strong>
        </div>
      )}

      {/* Row 2: Payment Status + Remaining Amount (current payment logic) */}
      <div className="taza-payment-status-row">
        <Field
          label="Payment Status *"
          error={errors.payment_status}
          htmlFor="ita_payment_status_select"
        >
          <select
            id="ita_payment_status_select"
            className={`jobOrderModal-select ${errors.payment_status ? "jobOrderModal-inputError" : ""}`}
            value={selectedStatus}
            onChange={handleStatusChange}
          >
            <option value="">Select payment status</option>
            <option value="PAID">Paid (Full Payment)</option>
            <option value="PARTIAL">Partial (Deposit + Remaining)</option>
            <option value="UNPAID">Unpaid</option>
            <option value="CREDIT">Credit</option>
          </select>
        </Field>

        <Field label="Remaining Amount (Auto)" htmlFor="ita_remaining_payment">
          <output
            id="ita_remaining_payment"
            className="jobOrderModal-input jobOrderModal-inputReadOnly ita-money-output"
          >
            {formatETB(remaining)}
          </output>
        </Field>
      </div>

      {isPartial && (
        <div className="ita-finance-subcard">
          <Field
            label="Deposited Amount (ETB) *"
            error={errors.paid_amount}
            htmlFor="ita_paid_amount"
          >
            <input
              id="ita_paid_amount"
              className={`jobOrderModal-input ${errors.paid_amount ? "jobOrderModal-inputError" : ""}`}
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Enter deposited amount..."
              {...register("paid_amount", {
                setValueAs: (v) => (v === "" || v === null || v === undefined ? "" : Number(v)),
              })}
            />
          </Field>

          <Field
            label="When to Be Paid Remaining *"
            error={errors.expected_payment_date}
            htmlFor="ita_expected_payment_date"
          >
            <input
              id="ita_expected_payment_date"
              type="date"
              className={`jobOrderModal-input ${errors.expected_payment_date ? "jobOrderModal-inputError" : ""}`}
              {...register("expected_payment_date")}
            />
          </Field>
        </div>
      )}

      {isDeferred && (
        <div className="taza-payment-deferred-row">
          <Field
            label="Expected Payment Date (Optional)"
            error={errors.expected_payment_date}
            htmlFor="ita_expected_payment_date_deferred"
          >
            <input
              id="ita_expected_payment_date_deferred"
              type="date"
              className="jobOrderModal-input"
              {...register("expected_payment_date")}
            />
          </Field>
        </div>
      )}

      {hasPayment && (
        <div className="ita-finance-subcard">
          <Field label="Payment Method *" error={errors.payment_method} htmlFor="ita_payment_method">
            <select
              id="ita_payment_method"
              className={`jobOrderModal-select ${errors.payment_method ? "jobOrderModal-inputError" : ""}`}
              {...register("payment_method", {
                onChange: () => {
                  setValue("payment_account_id", "");
                  setValue("payment_reference", "");
                  setValue("manual_bank_account", "");
                  setManualAccountMode(false);
                },
              })}
            >
              <option value="">Select payment method</option>
              <option value="cash">Cash</option>
              <option value="transfer">Bank Transfer</option>
              <option value="cheque">Cheque</option>
            </select>
          </Field>

          {method === "cash" && (
            <Field
              label="To Whom (Receiver Name) *"
              error={errors.payment_reference}
              htmlFor="ita_payment_reference"
            >
              <input
                id="ita_payment_reference"
                className={`jobOrderModal-input ${errors.payment_reference ? "jobOrderModal-inputError" : ""}`}
                {...register("payment_reference")}
                placeholder="Name of person who received cash"
              />
            </Field>
          )}

          {method === "transfer" && (
            <Field
              label={effectiveManualMode || !selectableAccounts.length ? "Bank Account Details *" : "To Which Bank Account *"}
              error={errors.payment_account_id || errors.payment_reference}
              htmlFor="ita_payment_account"
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {!effectiveManualMode && selectableAccounts.length > 0 && (
                  <select
                    id="ita_payment_account"
                    className={`jobOrderModal-select ${errors.payment_account_id ? "jobOrderModal-inputError" : ""}`}
                    {...register("payment_account_id")}
                  >
                    <option value="">Select bank account</option>
                    {selectableAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.account_name || a.name}
                        {a.bank_name ? ` - ${a.bank_name}` : ""}
                        {a.account_number ? ` (${a.account_number})` : ""}
                      </option>
                    ))}
                  </select>
                )}

                {(effectiveManualMode || selectableAccounts.length === 0) && (
                  <input
                    id="ita_payment_account"
                    className={`jobOrderModal-input ${errors.payment_account_id || errors.payment_reference ? "jobOrderModal-inputError" : ""}`}
                    placeholder="Enter bank name & account number..."
                    {...register("manual_bank_account")}
                  />
                )}

                {accountsError && (
                  <small style={{ color: "#f59e0b", fontSize: "11px" }}>{accountsError}</small>
                )}

                {selectableAccounts.length > 0 && (
                  <button
                    type="button"
                    style={{
                      background: "none",
                      border: "none",
                      padding: 0,
                      fontSize: "11px",
                      color: "var(--link-accent, #3b82f6)",
                      textAlign: "left",
                      cursor: "pointer",
                      alignSelf: "flex-start",
                    }}
                    onClick={() => {
                      const nextManual = !effectiveManualMode;
                      setManualAccountMode(nextManual);
                      if (nextManual) setValue("payment_account_id", "");
                      else setValue("manual_bank_account", "");
                    }}
                  >
                    {effectiveManualMode
                      ? "Choose from backend Payment Accounts"
                      : "Enter bank account manually instead"}
                  </button>
                )}
              </div>
            </Field>
          )}

          {method === "cheque" && (
            <>
              <Field
                label="To Whom (Payee / Receiver Name) *"
                error={errors.payment_reference}
                htmlFor="ita_cheque_receiver"
              >
                <input
                  id="ita_cheque_receiver"
                  className={`jobOrderModal-input ${errors.payment_reference ? "jobOrderModal-inputError" : ""}`}
                  {...register("payment_reference")}
                  placeholder="Payee or receiver name"
                />
              </Field>

              <div className="ita-finance-full">
                <Field
                  label={effectiveManualMode || !selectableAccounts.length ? "By Which Account (Manual Entry) *" : "By Which Account *"}
                  error={errors.payment_account_id}
                  htmlFor="ita_cheque_account"
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {!effectiveManualMode && selectableAccounts.length > 0 && (
                      <select
                        id="ita_cheque_account"
                        className={`jobOrderModal-select ${errors.payment_account_id ? "jobOrderModal-inputError" : ""}`}
                        {...register("payment_account_id")}
                      >
                        <option value="">Select account from backend</option>
                        {selectableAccounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.account_name || a.name}
                            {a.bank_name ? ` - ${a.bank_name}` : ""}
                            {a.account_number ? ` (${a.account_number})` : ""}
                          </option>
                        ))}
                      </select>
                    )}

                    {(effectiveManualMode || selectableAccounts.length === 0) && (
                      <input
                        id="ita_cheque_account"
                        className={`jobOrderModal-input ${errors.payment_account_id ? "jobOrderModal-inputError" : ""}`}
                        placeholder="Enter cheque bank / account number..."
                        {...register("manual_bank_account")}
                      />
                    )}

                    {selectableAccounts.length > 0 && (
                      <button
                        type="button"
                        style={{
                          background: "none",
                          border: "none",
                          padding: 0,
                          fontSize: "11px",
                          color: "var(--link-accent, #3b82f6)",
                          textAlign: "left",
                          cursor: "pointer",
                          alignSelf: "flex-start",
                        }}
                        onClick={() => {
                          const nextManual = !effectiveManualMode;
                          setManualAccountMode(nextManual);
                          if (nextManual) setValue("payment_account_id", "");
                          else setValue("manual_bank_account", "");
                        }}
                      >
                        {effectiveManualMode
                          ? "Choose from backend Payment Accounts"
                          : "Enter account manually instead"}
                      </button>
                    )}
                  </div>
                </Field>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
