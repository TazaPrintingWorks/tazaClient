import { useState, useEffect, useMemo } from "react";
import useModalLock from "@/component/lockedModal/useModalLock";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { FiX } from "react-icons/fi";
import { IconEdit, IconPencil, IconTrash } from "@tabler/icons-react";
import ConfirmDangerModal from "@/component/confirmDangerModal/ConfirmDangerModal";

import MaterialAndDesignePage from "./jobCreationPages/MaterialAndDesignePage";
import QuickFinanceFields from "./jobCreationPages/QuickFinanceFields";
import QuickJobDetails from "./jobCreationPages/QuickJobDetails";
import CustomerAndMachinePage from "./jobCreationPages/CustomerAndMachinePage";
import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import { useToast } from "@/hooks/useToast";
import { getApiErrorMessage } from "@/utils/phoneInput";
import { PAYMENT_STATUS_OPTIONS, VAT_RATE } from "../data/jobAddOptions";
import { useDispatch, useSelector } from "react-redux";
import { selectUsers } from "@/stateManagement/slices/user/userSlice";
import { selectJobPriceList } from "@/stateManagement/pricing/pricingSlice";
import { addNewJobItem, updateJobItem } from "@/stateManagement/jobs/jobsSlice";
import "./AddNewJob.css";

const todayIso = () => new Date().toISOString().slice(0, 10);

const getDefaultValues = () => ({
  customer_id: "",
  service_category: "PRINTING",
  production_type: "SAMPLE",
  job_type: "",
  quantity: "",
  unit: "pcs",
  machine_id: "",
  job_priority: "low",
  urgency_level: "normal",
  start_date: todayIso(),
  due_date: "",
  design_required: "no",
  sample_required: "yes",
  design_by: "",
  material_owner: "customer",
  material_used: "",
  stock_items: [],
  color: "",
  finish: "",
  size: "",
  attachment_name: "",
  attachment_url: "",
  unit_price: "",
  vat_rate: "15",
  vat_enabled: "vat",
  withholding_rate: "0",
  payment_status: "",
  payment_method: "",
  payment_account_id: "",
  payment_reference: "",
  manual_bank_account: "",
  expected_payment_date: "",
  paid_amount: 0,
  job_status: "PENDING",
  job_description: "",
  is_edit_mode: false,
});

const formatDateForInput = (dateStr) => {
  if (!dateStr) return "";
  return String(dateStr).split("T")[0];
};

const normalizeLower = (val, fallback = "") => {
  if (val === null || val === undefined) return fallback;
  return String(val).toLowerCase();
};

const mapJobDataToForm = (job) => {
  if (!job) return getDefaultValues();

  const mappedStockItems = Array.isArray(job.stock_items)
    ? job.stock_items.map((item) => {
        const nestedStock = item.stock_item || {};
        const id = item.stock_item_id || nestedStock.id || "";

        return {
          stock_item_id: String(id),
          quantity_used: Number(item.quantity_used) || 1,
          item_name: nestedStock.item_name || item.item_name || "Unknown Stock",
          available_quantity:
            nestedStock.available_quantity ?? item.available_quantity ?? null,
          unit: nestedStock.unit || item.unit || "",
          stock_item: item.stock_item || null,
        };
      })
    : [];

  const rawPrVatRate = Number(job.price_record?.vat_rate);
  const mappedVatPct = !job.price_record?.vat_enabled
    ? "0"
    : Number.isFinite(rawPrVatRate) && rawPrVatRate > 0
      ? String(rawPrVatRate <= 1 ? Math.round(rawPrVatRate * 100) : Math.round(rawPrVatRate))
      : "15";
  const mappedProductionType =
    job.production_type ||
    (job.sample_required === false ? "MASS_PRODUCTION" : "SAMPLE");
  const mappedUrgency =
    job.urgency_level ||
    (job.job_priority === "high" ? "urgent" : job.job_priority === "low" ? "normal" : "medium");

  return {
    customer_id: job.customer?.id || job.customer_id || "",
    service_category: String(job.service_category || "PRINTING").toUpperCase(),
    production_type: String(mappedProductionType).toUpperCase(),
    machine_id: job.machine?.id || job.machine_id || "",
    job_type: job.job_type || "",
    quantity: job.quantity ?? "",
    unit: job.unit || "pcs",
    job_priority: normalizeLower(job.job_priority, "low"),
    urgency_level: normalizeLower(mappedUrgency, "normal"),
    start_date: formatDateForInput(job.start_date) || todayIso(),
    due_date: formatDateForInput(job.due_date),
    design_required: job.design_required ? "yes" : "no",
    sample_required: mappedProductionType === "SAMPLE" ? "yes" : "no",
    design_by: job.design_by || "",
    attachment_name: job.attachment_name || "",
    attachment_url: job.attachment_url || "",
    material_owner: job.material_owner || "customer",
    material_used: job.material_used || "",
    stock_items: mappedStockItems,
    color: job.color || "",
    finish: job.finish || "",
    size: job.size || "",
    unit_price: job.price_record?.unit_price ?? "",
    vat_rate: ["0", "10", "15", "20"].includes(mappedVatPct) ? mappedVatPct : "15",
    vat_enabled: mappedVatPct === "0" ? "no_vat" : "vat",
    withholding_rate: String(Math.round(Number(job.price_record?.withholding_rate || 0))),
    payment_account_id: job.price_record?.payment_account_id || "",
    payment_method: job.price_record?.payment_method || "",
    payment_reference:
      job.price_record?.payment_reference ||
      job.price_record?.receiver_name ||
      "",
    manual_bank_account: "",
    payment_status:
      job.price_record?.payment_status || PAYMENT_STATUS_OPTIONS[0],
    paid_amount: job.price_record?.paid_amount ?? 0,
    expected_payment_date: formatDateForInput(
      job.price_record?.expected_payment_date,
    ),
    job_status: job.job_status || "PENDING",
    job_description: job.job_description || "",
    is_edit_mode: true,
  };
};

const optionalString = () => yup.string().nullable().optional();

const computeLinePricing = (parent) => {
  const qty = Number(parent?.quantity || 0);
  const unitPrice = Number(parent?.unit_price || 0);
  const safeQty = Number.isFinite(qty) && qty > 0 ? qty : 0;
  const safePrice = Number.isFinite(unitPrice) && unitPrice > 0 ? unitPrice : 0;
  const subtotal = Math.round(safeQty * safePrice * 100) / 100;

  const rawVat = parent?.vat_rate !== undefined && parent?.vat_rate !== null
    ? Number(parent.vat_rate)
    : parent?.vat_enabled === "no_vat"
      ? 0
      : VAT_RATE;
  const vatPct = [0, 10, 15, 20].includes(rawVat) ? rawVat : 15;
  const vat = Math.round(subtotal * (vatPct / 100) * 100) / 100;

  const rawWithhold = Number(parent?.withholding_rate ?? 0);
  const withholdPct = subtotal >= 10000 && [2, 3].includes(rawWithhold) ? rawWithhold : 0;
  const withholding =
    subtotal >= 10000 && withholdPct > 0
      ? Math.round(subtotal * (withholdPct / 100) * 100) / 100
      : 0;

  const total = Math.max(0, Math.round((subtotal + vat - withholding) * 100) / 100);
  return { subtotal, vatPct, vat, withholdPct, withholding, total };
};

const computeOrderTotal = (parent, options) => {
  const queuedTotal = Number(options?.context?.queuedTotal || 0);
  const line = computeLinePricing(parent);
  return Math.round((queuedTotal + line.total) * 100) / 100;
};

const MACHINE_REQUIRED_STATUSES = new Set([
  "IN_PRODUCTION",
  "COMPLETED",
  "DELIVERED",
]);

const schema = yup.object({
  customer_id: yup.string().required("Customer Name is required"),
  job_type: yup.string().trim().required("Job Type is required"),
  quantity: yup
    .number()
    .typeError("Enter a valid quantity")
    .positive("Quantity must be greater than 0")
    .required("Quantity is required"),
  unit_price: yup
    .number()
    .typeError("Enter a valid unit price")
    .moreThan(0, "Unit Price must be greater than zero")
    .required("Unit Price is required"),
  unit: optionalString(),
  machine_id: optionalString().test(
    "machine-required-for-production",
    "Machine selection is required for In Production / Completed / Delivered jobs",
    function (value) {
      const status = String(this.parent?.job_status || "").toUpperCase();
      if (MACHINE_REQUIRED_STATUSES.has(status) && !String(value || "").trim()) {
        return false;
      }
      return true;
    },
  ),
  service_category: optionalString(),
  production_type: optionalString(),
  urgency_level: optionalString(),
  job_priority: optionalString(),
  job_status: optionalString(),
  start_date: optionalString(),
  due_date: optionalString()
    .test(
      "due-date-required-on-create",
      "Required Due Date is required",
      function (value) {
        if (this.parent?.is_edit_mode) return true;
        return Boolean(String(value || "").trim());
      },
    )
    .test(
      "after-start",
      "Due date must be on or after order date",
      function (value) {
        return (
          !value ||
          !this.parent.start_date ||
          new Date(value) >= new Date(this.parent.start_date)
        );
      },
    ),
  design_required: optionalString(),
  sample_required: optionalString(),
  design_by: optionalString(),
  attachment_name: optionalString(),
  attachment_url: optionalString(),
  material_owner: optionalString(),
  material_used: yup.mixed().nullable().optional(),
  stock_items: yup.array().optional(),
  color: optionalString(),
  finish: optionalString(),
  size: optionalString(),
  vat_rate: optionalString(),
  vat_enabled: optionalString(),
  withholding_rate: optionalString(),
  payment_status: yup
    .string()
    .oneOf(["PAID", "PARTIAL", "UNPAID", "CREDIT"], "Please select a valid Payment Status")
    .required("Please select Payment Status"),
  paid_amount: yup
    .number()
    .transform((value, original) =>
      original === "" || original === null || Number.isNaN(value) ? 0 : value,
    )
    .min(0, "Deposited / paid amount cannot be negative")
    .test(
      "partial-deposit-valid",
      "For Partial payment, Deposited Amount must be greater than 0 and less than Total Price",
      function (value) {
        const status = String(this.parent?.payment_status || "").toUpperCase();
        if (status !== "PARTIAL") return true;
        const total = computeOrderTotal(this.parent, this.options);
        const amt = Number(value || 0);
        if (amt <= 0) return false;
        if (total > 0 && amt >= total - 0.001) return false;
        return true;
      },
    )
    .test(
      "paid-within-total",
      "Deposited / paid amount cannot exceed Total Price",
      function (value) {
        const total = computeOrderTotal(this.parent, this.options);
        if (!total) return true;
        return Number(value || 0) <= total + 0.001;
      },
    ),
  payment_method: optionalString().test(
    "payment-method-required",
    "Payment Method is required for Paid and Partial orders",
    function (value) {
      const status = String(this.parent?.payment_status || "").toUpperCase();
      if (["PAID", "PARTIAL"].includes(status) && !String(value || "").trim()) {
        return false;
      }
      return true;
    },
  ),
  payment_account_id: optionalString().test(
    "account-required-for-bank-or-cheque",
    "Select an account from the list or enter account details manually",
    function (value) {
      const status = String(this.parent?.payment_status || "").toUpperCase();
      if (!["PAID", "PARTIAL"].includes(status)) return true;
      const method = String(this.parent?.payment_method || "").toLowerCase();
      const manualBank = String(this.parent?.manual_bank_account || "").trim();
      const ref = String(this.parent?.payment_reference || "").trim();
      if (method === "transfer" && !String(value || "").trim() && !manualBank && !ref) {
        return false;
      }
      if (method === "cheque" && !String(value || "").trim() && !manualBank) {
        return this.createError({
          message: "Select which account for Cheque or enter account details manually",
        });
      }
      return true;
    },
  ),
  payment_reference: optionalString().test(
    "receiver-required-for-cash-and-cheque",
    "Receiver Name (To Whom) is required",
    function (value) {
      const status = String(this.parent?.payment_status || "").toUpperCase();
      if (!["PAID", "PARTIAL"].includes(status)) return true;
      const method = String(this.parent?.payment_method || "").toLowerCase();
      const text = String(value || "").trim();
      if (method === "cash" && !text) {
        return this.createError({ message: "To Whom (Receiver Name) is required for Cash payment" });
      }
      if (method === "cheque" && !text) {
        return this.createError({ message: "To Whom (Payee / Receiver Name) is required for Cheque payment" });
      }
      return true;
    },
  ),
  manual_bank_account: optionalString(),
  expected_payment_date: optionalString().test(
    "expected-date-required-for-partial",
    "Specify when the remaining balance will be paid",
    function (value) {
      const status = String(this.parent?.payment_status || "").toUpperCase();
      if (status === "PARTIAL" && !String(value || "").trim()) {
        return false;
      }
      return true;
    },
  ),
  job_description: optionalString(),
});

const formatMoney = (v) =>
  `ETB ${Number(v || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function CreateJobOrderModal({ itemGonnaEdited = null }) {
  const [isOpen, setIsOpen] = useState(false);
  const { lockClassName, overlayProps, containerProps } = useModalLock(isOpen);

  const { showToast } = useToast();
  const dispatch = useDispatch();
  const designers = useSelector(selectUsers) || [];
  const priceList = useSelector(selectJobPriceList) || [];

  const isEditMode = Boolean(itemGonnaEdited?.id);
  const [queuedJobs, setQueuedJobs] = useState([]);
  const [editingQueueIndex, setEditingQueueIndex] = useState(null);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const otherQueuedJobs = useMemo(
    () =>
      editingQueueIndex !== null
        ? queuedJobs.filter((_, idx) => idx !== editingQueueIndex)
        : queuedJobs,
    [queuedJobs, editingQueueIndex],
  );

  const queuedSubtotal = useMemo(
    () => Math.round(otherQueuedJobs.reduce((s, j) => s + Number(j.lineSubtotal || 0), 0) * 100) / 100,
    [otherQueuedJobs],
  );
  const queuedVat = useMemo(
    () => Math.round(otherQueuedJobs.reduce((s, j) => s + Number(j.lineVat || 0), 0) * 100) / 100,
    [otherQueuedJobs],
  );
  const queuedTotal = useMemo(
    () => Math.round(otherQueuedJobs.reduce((s, j) => s + Number(j.lineTotal || 0), 0) * 100) / 100,
    [otherQueuedJobs],
  );

  const formContext = useMemo(() => ({ queuedTotal }), [queuedTotal]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    trigger,
    control,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: getDefaultValues(),
    context: formContext,
    mode: "onBlur",
  });

  const activeJobType = watch("job_type") || "";
  const activeQuantity = watch("quantity");
  const activeUnitPrice = watch("unit_price");
  const hasActiveDraft = Boolean(
    String(activeJobType || "").trim() ||
      (activeQuantity !== "" && activeQuantity !== null && !Number.isNaN(Number(activeQuantity)) && Number(activeQuantity) > 0) ||
      (activeUnitPrice !== "" && activeUnitPrice !== null && !Number.isNaN(Number(activeUnitPrice)) && Number(activeUnitPrice) > 0),
  );

  const totalJobsCount =
    otherQueuedJobs.length + (hasActiveDraft || otherQueuedJobs.length === 0 ? 1 : 0);

  const batchSummary = useMemo(
    () => ({
      queuedCount: otherQueuedJobs.length,
      queuedSubtotal,
      queuedVat,
      queuedTotal,
      totalJobsCount,
    }),
    [otherQueuedJobs.length, queuedSubtotal, queuedVat, queuedTotal, totalJobsCount],
  );

  const handleOpen = () => {
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;
    setQueuedJobs([]);
    setEditingQueueIndex(null);
    if (itemGonnaEdited) {
      reset(mapJobDataToForm(itemGonnaEdited));
    } else {
      reset(getDefaultValues());
    }
  }, [itemGonnaEdited, isOpen, reset]);

  const buildJobItemPayload = (rawValues) => {
    const formattedStockItems =
      String(rawValues.material_owner || "").toLowerCase() === "company" &&
      Array.isArray(rawValues.stock_items)
        ? rawValues.stock_items.map((item) => ({
            stock_item_id: String(item.stock_item_id),
            quantity_used: Number(item.quantity_used) || 1,
            unit: item.unit || "",
            item_name: item.item_name || "",
          }))
        : [];

    const pricing = computeLinePricing(rawValues);
    const preset = priceList.find((p) => String(p.id) === String(rawValues.job_type));
    const displayName = preset?.item_name || String(rawValues.job_type || "").trim();

    const prodType = String(rawValues.production_type || "SAMPLE").toUpperCase();
    const urgLevel = String(rawValues.urgency_level || "normal").toLowerCase();
    const prioMap = { normal: "low", medium: "medium", urgent: "high", vurgent: "high" };

    return {
      queueId: rawValues.queueId || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      displayTitle: displayName,
      service_category: String(rawValues.service_category || "PRINTING").toUpperCase(),
      production_type: prodType,
      job_type: rawValues.job_type,
      quantity: Number(rawValues.quantity),
      unit: String(rawValues.unit || "").trim() || "pcs",
      unit_price: Number(rawValues.unit_price),
      vat_enabled: pricing.vatPct > 0,
      vat_rate: pricing.vatPct,
      withholding_rate: pricing.withholdPct,
      machine_id: rawValues.machine_id || null,
      start_date: rawValues.start_date || null,
      due_date: rawValues.due_date || null,
      urgency_level: urgLevel,
      job_priority: prioMap[urgLevel] || rawValues.job_priority || "medium",
      job_status: rawValues.job_status || "PENDING",
      design_required: rawValues.design_required !== "no",
      sample_required: prodType === "SAMPLE",
      design_by: rawValues.design_by || null,
      material_owner: rawValues.material_owner || "customer",
      material_used: rawValues.material_used || "",
      stock_items: formattedStockItems,
      color: rawValues.color || null,
      finish: rawValues.finish || null,
      size: rawValues.size || null,
      job_description: rawValues.job_description || null,
      attachment_name: rawValues.attachment_name || null,
      attachment_url: rawValues.attachment_url || null,
      rawFormSnapshot: { ...rawValues },
      lineSubtotal: pricing.subtotal,
      lineVat: pricing.vat,
      lineTotal: pricing.total,
    };
  };

  const resetActiveJobFieldsOnly = (preservedValues) => {
    reset({
      ...getDefaultValues(),
      customer_id: preservedValues.customer_id || "",
      start_date: preservedValues.start_date || todayIso(),
      payment_status: preservedValues.payment_status || "",
      payment_method: preservedValues.payment_method || "",
      payment_account_id: preservedValues.payment_account_id || "",
      payment_reference: preservedValues.payment_reference || "",
      manual_bank_account: preservedValues.manual_bank_account || "",
      expected_payment_date: preservedValues.expected_payment_date || "",
      paid_amount: preservedValues.paid_amount ?? 0,
    });
  };

  const validateCompanyStock = (vals) => {
    if (String(vals.material_owner || "").toLowerCase() !== "company") return true;
    const unavailable = (vals.stock_items || []).find(
      (item) =>
        !Number.isFinite(Number(item.quantity_used)) ||
        Number(item.quantity_used) <= 0 ||
        (Number.isFinite(Number(item.available_quantity)) &&
          Number(item.quantity_used) > Number(item.available_quantity)),
    );
    if (unavailable) {
      showToast(
        "error",
        `Please review company stock usage for ${unavailable.item_name || "the selected material"}.`,
      );
      return false;
    }
    return true;
  };

  const handleAddAnotherJob = async () => {
    const valid = await trigger([
      "job_type",
      "quantity",
      "unit_price",
      "machine_id",
      "due_date",
    ]);
    if (!valid) {
      showToast("error", "Complete Job Type, Quantity, and Unit Price before adding another job.");
      return;
    }
    const vals = getValues();
    if (!validateCompanyStock(vals)) return;

    const entry = buildJobItemPayload(vals);
    if (editingQueueIndex !== null) {
      setQueuedJobs((prev) =>
        prev.map((item, idx) => (idx === editingQueueIndex ? entry : item)),
      );
      setEditingQueueIndex(null);
      showToast("success", `Updated Job #${editingQueueIndex + 1}. Ready to add next job.`);
    } else {
      setQueuedJobs((prev) => [...prev, entry]);
      showToast("success", `Added "${entry.displayTitle}" to order. Enter the next job details.`);
    }
    resetActiveJobFieldsOnly(vals);
  };

  const handleEditQueuedJob = (idx) => {
    const target = queuedJobs[idx];
    if (!target?.rawFormSnapshot) return;
    const current = getValues();
    reset({
      ...target.rawFormSnapshot,
      customer_id: current.customer_id || target.rawFormSnapshot.customer_id,
      payment_status: current.payment_status || "",
      payment_method: current.payment_method || "",
      payment_account_id: current.payment_account_id || "",
      payment_reference: current.payment_reference || "",
      manual_bank_account: current.manual_bank_account || "",
      expected_payment_date: current.expected_payment_date || "",
      paid_amount: current.paid_amount ?? 0,
    });
    setEditingQueueIndex(idx);
  };

  const handleRemoveQueuedJob = (idx) => {
    setQueuedJobs((prev) => prev.filter((_, i) => i !== idx));
    if (editingQueueIndex === idx) {
      setEditingQueueIndex(null);
      resetActiveJobFieldsOnly(getValues());
    } else if (editingQueueIndex !== null && editingQueueIndex > idx) {
      setEditingQueueIndex(editingQueueIndex - 1);
    }
  };

  const buildPaymentDetails = (payload, grandTotal) => {
    const selectedPaymentStatus = String(payload.payment_status || "UNPAID").toUpperCase();
    const paidAmount =
      selectedPaymentStatus === "PAID"
        ? grandTotal
        : selectedPaymentStatus === "PARTIAL"
          ? Math.min(
              Math.max(Math.round(Number(payload.paid_amount || 0) * 100) / 100, 0),
              grandTotal,
            )
          : 0;
    const derivedPaymentStatus =
      selectedPaymentStatus === "PAID" || (grandTotal > 0 && paidAmount >= grandTotal)
        ? "PAID"
        : paidAmount > 0
          ? "PARTIAL"
          : selectedPaymentStatus === "CREDIT"
            ? "CREDIT"
            : "UNPAID";
    const hasPayment = paidAmount > 0;
    const method = hasPayment ? String(payload.payment_method || "").toLowerCase() || null : null;
    const refText = hasPayment ? String(payload.payment_reference || "").trim() || null : null;
    const manualAccount = hasPayment
      ? String(payload.manual_bank_account || "").trim() || null
      : null;

    return {
      payment_status: derivedPaymentStatus,
      paid_amount: paidAmount,
      expected_payment_date:
        derivedPaymentStatus === "PAID" ? null : payload.expected_payment_date || null,
      payment_method: method,
      payment_account_id:
        hasPayment && ["transfer", "cheque"].includes(method)
          ? payload.payment_account_id || null
          : null,
      payment_reference: refText || (method === "transfer" ? manualAccount : null),
      manual_bank_account: manualAccount,
      receiver_name: hasPayment && ["cash", "cheque"].includes(method) ? refText : null,
    };
  };

  const submitBatchJobs = async (customerId, jobItems, paymentPayload) => {
    setBatchSubmitting(true);
    try {
      const cleanJobs = jobItems.map((entry) => {
        const clone = { ...entry };
        delete clone.queueId;
        delete clone.displayTitle;
        delete clone.rawFormSnapshot;
        delete clone.lineSubtotal;
        delete clone.lineVat;
        delete clone.lineTotal;
        return clone;
      });
      const response = await axiosInstance.post(ENDPOINTS.JOBS.CREATE_BATCH, {
        customer_id: customerId,
        jobs: cleanJobs,
        payment: paymentPayload,
      });
      const createdList = Array.isArray(response.data?.items) ? response.data.items : [];
      for (let i = createdList.length - 1; i >= 0; i -= 1) {
        dispatch(addNewJobItem(createdList[i]));
      }
      const createdNumbers = createdList.map((j) => j.job_number).filter(Boolean).join(", ");
      showToast(
        "success",
        createdNumbers
          ? `Created ${createdList.length} job orders: ${createdNumbers}`
          : `${createdList.length || cleanJobs.length} job orders created successfully!`,
      );
      onClose();
    } catch (error) {
      showToast("error", getApiErrorMessage(error, "Something went wrong. Please try again."));
    } finally {
      setBatchSubmitting(false);
    }
  };

  const onSubmit = async (payload) => {
    if (!validateCompanyStock(payload)) return;

    if (!isEditMode && otherQueuedJobs.length > 0) {
      const activeEntry = buildJobItemPayload(payload);
      const combined =
        editingQueueIndex !== null
          ? queuedJobs.map((item, idx) => (idx === editingQueueIndex ? activeEntry : item))
          : [...queuedJobs, activeEntry];
      const grandTotal =
        Math.round(combined.reduce((sum, item) => sum + Number(item.lineTotal || 0), 0) * 100) / 100;
      const paymentPayload = buildPaymentDetails(payload, grandTotal);
      await submitBatchJobs(payload.customer_id, combined, paymentPayload);
      return;
    }

    const linePricing = computeLinePricing(payload);
    const total = linePricing.total;
    const paymentPayload = buildPaymentDetails(payload, total);
    const prodType = String(payload.production_type || "SAMPLE").toUpperCase();
    const urgLevel = String(payload.urgency_level || "normal").toLowerCase();
    const prioMap = { normal: "low", medium: "medium", urgent: "high", vurgent: "high" };

    const formattedStockItems = Array.isArray(payload.stock_items)
      ? payload.stock_items.map((item) => ({
          stock_item_id: String(item.stock_item_id),
          quantity_used: Number(item.quantity_used) || 1,
        }))
      : [];

    const preparedPayload = {
      ...payload,
      unit: String(payload.unit || "").trim() || "pcs",
      material_owner: isEditMode
        ? itemGonnaEdited?.material_owner || "customer"
        : payload.material_owner || "customer",
      material_used: payload.material_used || "",
      machine_id: payload.machine_id || null,
      design_by: payload.design_by || null,
      size: payload.size || null,
      urgency_level: urgLevel,
      job_priority: prioMap[urgLevel] || payload.job_priority || "medium",
      production_type: prodType,
      job_status: payload.job_status || "PENDING",
      stock_items:
        String(payload.material_owner).toLowerCase() === "company"
          ? formattedStockItems
          : [],
      vat_enabled: linePricing.vatPct > 0,
      vat_rate: linePricing.vatPct,
      withholding_rate: linePricing.withholdPct,
      service_category: String(payload.service_category || "PRINTING").toUpperCase(),
      design_required: payload.design_required !== "no",
      sample_required: prodType === "SAMPLE",
      attachment_name: payload.attachment_name || null,
      attachment_url: payload.attachment_url || null,
      start_date: payload.start_date || null,
      due_date: payload.due_date || null,
      ...paymentPayload,
    };

    delete preparedPayload.is_edit_mode;

    try {
      if (isEditMode) {
        const response = await axiosInstance.patch(
          ENDPOINTS.JOBS.UPDATE(itemGonnaEdited.id),
          preparedPayload,
        );
        if (response.data) {
          dispatch(updateJobItem(response.data));
          showToast("success", `Job order ${response.data.job_number || ""} updated successfully!`);
        }
      } else {
        const response = await axiosInstance.post(
          ENDPOINTS.JOBS.CREATE,
          preparedPayload,
        );
        dispatch(addNewJobItem(response.data));
        showToast(
          "success",
          response.data?.job_number
            ? `Job order ${response.data.job_number} created successfully!`
            : "Job order created successfully!",
        );
      }

      onClose();
    } catch (error) {
      showToast("error", getApiErrorMessage(error, "Something went wrong. Please try again."));
    }
  };

  const handleSubmitOrderClick = async (e) => {
    if (!isEditMode && otherQueuedJobs.length > 0 && !hasActiveDraft) {
      e.preventDefault();
      const paymentOk = await trigger([
        "customer_id",
        "payment_status",
        "paid_amount",
        "payment_method",
        "payment_account_id",
        "payment_reference",
        "manual_bank_account",
        "expected_payment_date",
      ]);
      if (!paymentOk) {
        showToast("error", "Please review the highlighted customer or payment fields.");
        return;
      }
      const vals = getValues();
      const grandTotal =
        Math.round(otherQueuedJobs.reduce((sum, item) => sum + Number(item.lineTotal || 0), 0) * 100) /
        100;
      const paymentPayload = buildPaymentDetails(vals, grandTotal);
      await submitBatchJobs(vals.customer_id, otherQueuedJobs, paymentPayload);
    }
  };

  const onClose = () => {
    setConfirmDiscardOpen(false);
    setIsOpen(false);
    setQueuedJobs([]);
    setEditingQueueIndex(null);
    reset(getDefaultValues());
  };

  const hasUnsavedWork = isEditMode
    ? isDirty
    : Boolean(
        queuedJobs.length > 0 ||
          isDirty ||
          hasActiveDraft ||
          watch("customer_id") ||
          String(watch("job_description") || "").trim() ||
          (watch("stock_items") || []).length > 0,
      );

  const requestClose = () => {
    if (isSubmitting || batchSubmitting) return;
    if (hasUnsavedWork) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  };

  return (
    <>
      {isEditMode ? (
        <button
          type="button"
          onClick={handleOpen}
          className="job-action-btn job-action-edit"
          title="Edit job order"
          aria-label="Edit job order"
        >
          <IconPencil size={15} stroke={2} />
        </button>
      ) : (
        <button type="button" onClick={handleOpen} className="job-btn-add">
          Add New Job
        </button>
      )}

      {isOpen && (
        <div
          className="jobOrderModal-overlay"
          role="presentation"
          {...overlayProps}
        >
          <div
            className={`jobOrderModal-container ${lockClassName}`.trim()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ita-quick-title"
            {...containerProps}
          >
            <div className="jobOrderModal-header">
              <div>
                <h2 id="ita-quick-title" className="jobOrderModal-title">
                  {isEditMode
                    ? `Edit Job Order (${itemGonnaEdited?.job_number || ""})`
                    : "Create Job Order"}
                </h2>
                <p className="jobOrderModal-subtitle">
                  Customer, service category, workflow routing, specifications, and payment details in one work order form.
                </p>
              </div>
              <button
                type="button"
                className="jobOrderModal-closeBtn"
                onClick={requestClose}
                aria-label="Close"
              >
                <FiX size={18} />
              </button>
            </div>

            <form
              className="jobOrderModal-body ita-quick-order"
              id="ita-quick-job-form"
              autoComplete="off"
              onSubmit={handleSubmit(onSubmit, (formErrors) => {
                const firstErr = Object.values(formErrors)?.[0]?.message;
                showToast("error", firstErr || "Please review the highlighted fields.");
              })}
            >
              <section className="ita-quick-section ita-customer-section">
                <CustomerAndMachinePage
                  customerOnly
                  watch={watch}
                  errors={errors}
                  setValue={setValue}
                  register={register}
                  initialCustomer={itemGonnaEdited?.customer}
                />
              </section>

              {!isEditMode && queuedJobs.length > 0 && (
                <section className="ita-quick-section ita-queued-jobs-card">
                  <div className="jobOrderModal-sectionHeading ita-job-heading-row">
                    <span>JOBS ADDED FOR THIS CUSTOMER ({queuedJobs.length})</span>
                    <strong>Subtotal + VAT: {formatMoney(queuedSubtotal + queuedVat)}</strong>
                  </div>
                  <div className="ita-queued-jobs-list">
                    {queuedJobs.map((item, idx) => (
                      <div
                        key={item.queueId}
                        className={`ita-queued-job-row${editingQueueIndex === idx ? " is-editing" : ""}`}
                      >
                        <div className="ita-queued-job-main">
                          <span className="ita-queued-job-idx">#{idx + 1}</span>
                          <strong className="ita-queued-job-title">{item.displayTitle}</strong>
                          <span className="ita-queued-job-meta">
                            {item.quantity} {item.unit} × {formatMoney(item.unit_price)}
                            {item.vat_enabled ? " + VAT" : " (No VAT)"}
                          </span>
                        </div>
                        <div className="ita-queued-job-right">
                          <strong className="ita-queued-job-total">{formatMoney(item.lineTotal)}</strong>
                          <button
                            type="button"
                            className="ita-queued-action"
                            title="Edit this job"
                            onClick={() => handleEditQueuedJob(idx)}
                          >
                            <IconEdit size={14} />
                          </button>
                          <button
                            type="button"
                            className="ita-queued-action is-danger"
                            title="Remove this job"
                            onClick={() => handleRemoveQueuedJob(idx)}
                          >
                            <IconTrash size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <div className="ita-order-main-columns">
                <section className="ita-quick-section ita-job-section">
                  <QuickJobDetails
                    watch={watch}
                    setValue={setValue}
                    errors={errors}
                    register={register}
                    designers={designers}
                    initialMachine={itemGonnaEdited?.machine}
                    isEditMode={isEditMode}
                    onAddAnotherJob={handleAddAnotherJob}
                    editingQueueIndex={editingQueueIndex}
                  />
                  {String(watch("material_owner") || "").toLowerCase() === "company" && (
                    <div className="ita-stock-selection">
                      <MaterialAndDesignePage
                        compactStockOnly
                        errors={errors}
                        control={control}
                        register={register}
                        setValue={setValue}
                        watch={watch}
                        isEdit={isEditMode}
                      />
                    </div>
                  )}
                </section>
                <section className="ita-quick-section ita-finance-section">
                  <QuickFinanceFields
                    watch={watch}
                    setValue={setValue}
                    errors={errors}
                    register={register}
                    batchSummary={batchSummary}
                  />
                </section>
              </div>
            </form>
            <div className="jobOrderModal-footer ita-quick-footer">
              <span>Client, Category, Job Type, Qty, Due Date &amp; Payment are required.</span>
              <div className="ita-quick-buttons">
                <button
                  type="button"
                  className="jobOrderModal-btn jobOrderModal-btnGhost"
                  onClick={requestClose}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="ita-quick-job-form"
                  className="jobOrderModal-btn jobOrderModal-btnPrimary"
                  disabled={isSubmitting || batchSubmitting}
                  onClick={handleSubmitOrderClick}
                >
                  {isSubmitting || batchSubmitting
                    ? "Saving…"
                    : isEditMode
                      ? "Update Job"
                      : totalJobsCount > 1
                        ? `Create ${totalJobsCount} Jobs`
                        : "Create Job"}
                </button>
              </div>
            </div>
          </div>
          <ConfirmDangerModal
            isOpen={confirmDiscardOpen}
            title={isEditMode ? "Discard Job Edits?" : "Discard Unsaved Job Order?"}
            targetLabel={
              queuedJobs.length > 0
                ? `${totalJobsCount} job(s) prepared`
                : activeJobType
                  ? String(activeJobType)
                  : "Current Job Order Form"
            }
            warningText="You have started entering job order details that have not been saved yet. Closing now will discard all entered data."
            confirmLabel="Yes, Discard & Close"
            onConfirm={onClose}
            onClose={() => setConfirmDiscardOpen(false)}
          />
        </div>
      )}
    </>
  );
}
