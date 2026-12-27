/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useRef, useState } from "react";
import {
  FiDollarSign,
  FiSearch,
  FiChevronDown,
  FiX,
  FiCheck,
} from "react-icons/fi";
import Field, { SelectWrap } from "../components/Field";
import { toTitleCase } from "../../helper/toTitleCase";
import {
  PAYMENT_STATUS_OPTIONS,
  VAT_OPTIONS,
  VAT_RATE,
} from "../../data/jobAddOptions";
import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import "./CustomerAndMachinePage.css"; // reuse the searchableSelect-* classes

const formatCurrency = (value = 0) =>
  `ETB ${Number(value || 0).toLocaleString("en-US", {minimumFractionDigits:2,maximumFractionDigits:2})}`;

const accountLabel = (acc) => {
  const name = acc?.account_name || acc?.name || "Unnamed account";
  const bank = acc?.bank_name ? ` - ${acc.bank_name}` : "";
  const number = acc?.account_number ? ` (${acc.account_number})` : "";
  return `${name}${bank}${number}`;
};

export default function FinanceAndSummaryPage({
  errors,
  register,
  watch,
  setValue,
  initialPaymentAccount = null,
}) {
  // Form Values
  const quantity = Number(watch("quantity")) || 0;
  const unitPrice = Number(watch("unit_price")) || 0;
  const paymentMethod = watch("payment_method");
  const vatEnabled = watch("vat_enabled") === "vat";
  const paymentStatus = watch("payment_status")?.toLowerCase() || "";
  const paidAmountInput = watch("paid_amount");
  const selectedPaymentAccountId = watch("payment_account_id");

  // Dynamic Status Flags
  const isUnpaid = paymentStatus === "unpaid";
  const isCredit = paymentStatus === "credit";
  const isFullyPaid = paymentStatus === "paid";
  const isPartiallyPaid = paymentStatus === "partial";

  // I show payment method only for fully paid jobs.
  const showPaymentMethod = isFullyPaid;
  const isTransferPayment = paymentMethod === "transfer";
  const isReceiverPayment = ["cash", "cheque"].includes(paymentMethod);
  const showAccountDetails = isFullyPaid && isTransferPayment;
  const showReceiverName = isFullyPaid && isReceiverPayment;
  // Expected payment date is optional, including for partial payments.
  const requiresExpectedDate = isUnpaid || isPartiallyPaid || isCredit;

  // Calculations
  const subtotal = Math.round(quantity * unitPrice * 100) / 100;
  const vatAmount = vatEnabled ? Math.round(subtotal * VAT_RATE) / 100 : 0;
  const totalAmount = Math.round((subtotal + vatAmount) * 100) / 100;

  /* ------------------------------------------------------------------ */
  /* PAYMENT ACCOUNT SEARCHABLE DROPDOWN STATE                          */
  /* ------------------------------------------------------------------ */
  const [accountSearch, setAccountSearch] = useState("");
  const [allAccounts, setAllAccounts] = useState([]); // full fetched list
  const [accountOptions, setAccountOptions] = useState([]); // filtered/displayed
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountsError, setAccountsError] = useState(null);
  // Seed from the job being edited so the picker shows the right account
  // even before the fetch resolves.
  const [selectedAccountObj, setSelectedAccountObj] = useState(
    initialPaymentAccount?.id === selectedPaymentAccountId
      ? initialPaymentAccount
      : null,
  );
  const accountDropdownRef = useRef(null);
  const requestIdRef = useRef(0);

  // Re-seed if the edited job changes without the component unmounting.
  useEffect(() => {
    if (initialPaymentAccount?.id === selectedPaymentAccountId) {
      setSelectedAccountObj(initialPaymentAccount);
    }
  }, [initialPaymentAccount, selectedPaymentAccountId]);

  // Auto-reset paid_amount to 0 if status changes to "unpaid" or "credit"
  useEffect(() => {
    if (isUnpaid || isCredit) {
      setValue("paid_amount", 0, { shouldValidate: true });
    }
    if (!isFullyPaid) {
      setValue("payment_method", "", { shouldValidate: true });
      setValue("payment_account_id", null, { shouldValidate: true });
      setValue("payment_reference", "", { shouldValidate: true });
      setSelectedAccountObj(null);
      setAccountSearch("");
      setIsAccountOpen(false);
    }
  }, [isUnpaid, isCredit, isFullyPaid, setValue]);

  useEffect(() => {
    if (!isFullyPaid || paymentMethod === "transfer") {
      // I clear the receiver when transfer is selected or the job is not paid.
      setValue("payment_reference", "", { shouldValidate: true });
    }
    if (!isFullyPaid || paymentMethod !== "transfer") {
      // I clear the bank account whenever transfer is no longer applicable.
      setValue("payment_account_id", null, { shouldValidate: true });
      setSelectedAccountObj(null);
      setIsAccountOpen(false);
    }
  }, [isFullyPaid, paymentMethod, setValue]);

  // Sync form state when totalAmount changes while fully paid
  useEffect(() => {
    if (isFullyPaid) {
      setValue("paid_amount", totalAmount, { shouldValidate: true });
    }
  }, [isFullyPaid, totalAmount, setValue]);

  // Handle outside clicks to close the dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        accountDropdownRef.current &&
        !accountDropdownRef.current.contains(event.target)
      ) {
        setIsAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch payment accounts once whenever the section becomes visible.
  // Uses a requestId guard instead of an isMounted flag so a stale response
  // from a rapid status toggle can never overwrite fresher state.
  useEffect(() => {
    if (!showAccountDetails) return;

    const thisRequestId = ++requestIdRef.current;

    const fetchAccounts = async () => {
      setAccountLoading(true);
      setAccountsError(null);
      try {
        const response = await axiosInstance.get(
          `${ENDPOINTS.PRICING_PAYMENTS.PAYMENT_ACCOUNTS}?active_only=true&payment_method=transfer`,
        );
        if (thisRequestId !== requestIdRef.current) return;

        const raw = response.data;
        const accountsData = Array.isArray(raw)
          ? raw
          : raw?.items || raw?.list || raw?.data || raw?.results || [];

        setAllAccounts(accountsData);
        setAccountOptions(accountsData);

        const currentId = watch("payment_account_id");
        const hasExistingAccount = accountsData.some(
          (acc) => String(acc.id) === String(currentId),
        );

        if (!hasExistingAccount && accountsData.length > 0) {
          const defaultAcc =
            accountsData.find((acc) => acc.is_default) || accountsData[0];
          if (defaultAcc) {
            setValue("payment_account_id", defaultAcc.id, {
              shouldValidate: true,
            });
            setSelectedAccountObj(defaultAcc);
          }
        } else if (hasExistingAccount) {
          const found = accountsData.find(
            (acc) => String(acc.id) === String(currentId),
          );
          if (found) setSelectedAccountObj(found);
        }
      } catch (error) {
        if (thisRequestId !== requestIdRef.current) return;
        console.error("Failed to fetch payment accounts:", error);
        setAccountsError("Failed to load payment accounts.");
        setAllAccounts([]);
        setAccountOptions([]);
      } finally {
        if (thisRequestId === requestIdRef.current) {
          setAccountLoading(false);
        }
      }
    };

    fetchAccounts();
  }, [showAccountDetails, setValue, watch]);

  // Client-side filter as the user types (list of accounts is typically
  // small, so no need to debounce/hit the API again).
  useEffect(() => {
    if (!accountSearch.trim()) {
      setAccountOptions(allAccounts);
      return;
    }
    const q = accountSearch.trim().toLowerCase();
    setAccountOptions(
      allAccounts.filter((acc) => {
        const name = (acc.account_name || acc.name || "").toLowerCase();
        const bank = (acc.bank_name || "").toLowerCase();
        const number = (acc.account_number || "").toLowerCase();
        return name.includes(q) || bank.includes(q) || number.includes(q);
      }),
    );
  }, [accountSearch, allAccounts]);

  // Keep the displayed selection in sync if the id changes from elsewhere
  // (e.g. form reset) and we already have the accounts list loaded.
  useEffect(() => {
    if (!selectedPaymentAccountId) {
      setSelectedAccountObj(null);
      return;
    }
    const found = allAccounts.find(
      (acc) => String(acc.id) === String(selectedPaymentAccountId),
    );
    if (found) setSelectedAccountObj(found);
  }, [selectedPaymentAccountId, allAccounts]);

  const handleSelectAccount = (account) => {
    setSelectedAccountObj(account);
    setValue("payment_account_id", account.id, { shouldValidate: true });
    setIsAccountOpen(false);
    setAccountSearch("");
  };

  const handleClearAccount = (e) => {
    e.stopPropagation();
    setSelectedAccountObj(null);
    setValue("payment_account_id", "", { shouldValidate: true });
    setAccountSearch("");
  };

  // Determine actual effective paid amount for display & calculations
  const effectivePaidAmount = isUnpaid || isCredit
    ? 0
    : isFullyPaid
      ? totalAmount
      : Number(paidAmountInput) || 0;

  const remainingAmount = Math.max(0, Math.round((totalAmount - effectivePaidAmount) * 100) / 100);

  return (
    <div className="jobOrderModal-stepContent">
      <div className="jobOrderModal-sectionHeading">
        <FiDollarSign className="jobOrderModal-sectionIcon" />
        <span>PRICE & PAYMENT</span>
      </div>

      {/* Row 1: Unit Price & Sub Total */}
      <div className="jobOrderModal-row">
        <Field
          label="Unit Price"
          error={errors.unit_price}
          htmlFor="unit_price"
        >
          <input
            id="unit_price"
            type="number"
            step="0.01"
            className={`jobOrderModal-input ${
              errors.unit_price ? "jobOrderModal-inputError" : ""
            }`}
            placeholder="0.00"
            {...register("unit_price", { valueAsNumber: true })}
          />
        </Field>

        <div className="ita-field-extra"><Field label="Sub Total">
          <input
            className="jobOrderModal-input jobOrderModal-inputReadOnly"
            value={formatCurrency(subtotal)}
            readOnly
          />
        </Field></div>
      </div>

      {/* Row 2: VAT Status & Total */}
      <div className="jobOrderModal-row">
        <Field
          label="VAT Status"
          error={errors.vat_enabled}
          htmlFor="vat_enabled"
        >
          <SelectWrap hasError={!!errors.vat_enabled}>
            <select
              id="vat_enabled"
              className="jobOrderModal-select"
              {...register("vat_enabled")}
            >
              {VAT_OPTIONS.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </SelectWrap>
        </Field>

        <Field label="Total Price (auto-calculated)">
          <input
            className="jobOrderModal-input jobOrderModal-inputReadOnly"
            value={formatCurrency(totalAmount)}
            readOnly
          />
        </Field>
      </div>

      {/* Row 3: Payment Status & Paid Amount */}
      <div className="jobOrderModal-row">
        <Field
          label="Payment Status"
          error={errors.payment_status}
          htmlFor="payment_status"
        >
          <SelectWrap hasError={!!errors.payment_status}>
            <select
              id="payment_status"
              className="jobOrderModal-select"
              {...register("payment_status")}
            >
              <option value="">Select status</option>
              {PAYMENT_STATUS_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {toTitleCase(p)}
                </option>
              ))}
            </select>
          </SelectWrap>
        </Field>

        {/* Paid Amount Field */}
        <Field
          label={isPartiallyPaid ? "Advance Payment (upfront)" : "Paid Amount"}
          error={errors.paid_amount}
          htmlFor="paid_amount"
        >
          <input
            id="paid_amount"
            type="number"
            step="0.01"
            min="0"
            disabled={isUnpaid || isCredit}
            readOnly={isFullyPaid}
            className={`jobOrderModal-input ${
              isFullyPaid || isUnpaid || isCredit ? "jobOrderModal-inputReadOnly" : ""
            } ${errors.paid_amount ? "jobOrderModal-inputError" : ""}`}
            placeholder="0"
            {...register("paid_amount", { valueAsNumber: true })}
          />
        </Field>
      </div>

      <div className="ita-advanced-row">{showPaymentMethod && (
        <div className="jobOrderModal-row">
          <Field
            label="Payment Method"
            error={errors.payment_method}
            htmlFor="payment_method"
          >
            <select
              id="payment_method"
              className={`jobOrderModal-select ${
                errors.payment_method ? "jobOrderModal-inputError" : ""
              }`}
              {...register("payment_method")}
            >
              <option value="">Select Payment Method</option>
              <option value="cash">Cash</option>
              <option value="transfer">Bank Transfer</option>
              <option value="cheque">Cheque</option>
            </select>
          </Field>

          <Field
            label="Receiver Name"
            error={errors.payment_reference}
            htmlFor="payment_reference"
          >
            {showReceiverName ? (
              <input
                id="payment_reference"
                type="text"
                className={`jobOrderModal-input ${
                  errors.payment_reference ? "jobOrderModal-inputError" : ""
                }`}
                placeholder="Enter receiver name"
                {...register("payment_reference")}
              />
            ) : (
              <input
                className="jobOrderModal-input jobOrderModal-inputReadOnly"
                value="Only required for cash or cheque"
                readOnly
              />
            )}
          </Field>
        </div>
      )}

      {showAccountDetails && (
        <div className="paymentDetails-section">
          <div className="jobOrderModal-row">
            <Field
              label="Bank Account"
              error={errors.payment_account_id || accountsError}
              htmlFor="payment_account_id"
            >
              <input type="hidden" {...register("payment_account_id")} />
              <div className="searchableSelect-container" ref={accountDropdownRef}>
                <div
                  className={`searchableSelect-trigger ${
                    errors.payment_account_id || accountsError
                      ? "jobOrderModal-inputError"
                      : ""
                  }`}
                  onClick={() =>
                    !accountLoading && setIsAccountOpen(!isAccountOpen)
                  }
                >
                  {selectedAccountObj ? (
                    <div className="searchableSelect-selectedValue">
                      <span>{accountLabel(selectedAccountObj)}</span>
                      <FiX
                        className="searchableSelect-clearIcon"
                        onClick={handleClearAccount}
                      />
                    </div>
                  ) : (
                    <span className="searchableSelect-placeholder">
                      {accountLoading
                        ? "Loading bank accounts..."
                        : accountsError
                          ? "Failed to load bank accounts"
                          : "Select bank account..."}
                    </span>
                  )}
                  <FiChevronDown className="searchableSelect-arrowIcon" />
                </div>

                {isAccountOpen && (
                  <div className="searchableSelect-dropdown">
                    <div className="searchableSelect-searchBox">
                      <FiSearch className="searchableSelect-searchIcon" />
                      <input
                        type="text"
                        className="searchableSelect-input"
                        placeholder="Search bank or account number..."
                        value={accountSearch}
                        onChange={(e) => setAccountSearch(e.target.value)}
                        autoFocus
                      />
                    </div>
                    <ul className="searchableSelect-list">
                      {accountLoading ? (
                        <li className="searchableSelect-stateMessage">Loading bank accounts...</li>
                      ) : accountOptions.length > 0 ? (
                        accountOptions.map((acc) => {
                          const isSelected = String(acc.id) === String(selectedPaymentAccountId);
                          return (
                            <li
                              key={acc.id}
                              className={`searchableSelect-option ${isSelected ? "selected" : ""}`}
                              onClick={() => handleSelectAccount(acc)}
                            >
                              <div className="searchableSelect-optionText">
                                <span className="searchableSelect-name">
                                  {acc.account_name || acc.name || "Unnamed account"}
                                </span>
                                {(acc.bank_name || acc.account_number) && (
                                  <span className="searchableSelect-code">
                                    {[acc.bank_name, acc.account_number].filter(Boolean).join(" - ")}
                                  </span>
                                )}
                              </div>
                              {isSelected && <FiCheck className="searchableSelect-checkIcon" />}
                            </li>
                          );
                        })
                      ) : (
                        <li className="searchableSelect-stateMessage">No active bank-transfer accounts found</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </Field>
          </div>
        </div>
      )}

      {/* EXPECTED PAYMENT DATE FIELD (Shown for Unpaid, Partially Paid, & Credit) */}
      {requiresExpectedDate && (
        <div className="jobOrderModal-row">
          <Field
            label="Expected Payment Date (optional)"
            error={errors.expected_payment_date}
            htmlFor="expected_payment_date"
          >
            <input
              id="expected_payment_date"
              type="date"
              className={`jobOrderModal-input ${
                errors.expected_payment_date ? "jobOrderModal-inputError" : ""
              }`}
              {...register("expected_payment_date")}
            />
          </Field>
        </div>
      )}

      <div className="ita-advanced-row">
        <Field
          label="Job Description / Notes"
          error={errors.job_description}
          htmlFor="job_description"
        >
          <textarea
            id="job_description"
            className={`jobOrderModal-input`}
            placeholder="Transaction description or notes..."
            {...register("job_description")}
          />
        </Field>
      </div>

      </div>

      {/* Realtime Remaining Calculation */}
      <div className="jobOrderModal-remainingBox">
        Remaining (auto-calculated): <strong>{formatCurrency(remainingAmount)}</strong>
      </div>
    </div>
  );
}
