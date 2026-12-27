import { formatCompactNumber } from "./formatCompactNumber";

// Shared utility functions for IDMP-27 job-order screens.
// These utilities keep formatting, status colors, and pricing calculation consistent across list/create/edit/detail pages.

export const formatCurrency = (value) =>
  `ETB ${formatCompactNumber(value, { decimals: 1 })}`;

export const normalizeStatusClass = (status) =>
  String(status || "")
    .toLowerCase()
    .replaceAll("_", "-")
    .replaceAll(" ", "-");


export const getDisplayJobType = (jobType) => {
  const value = String(jobType || '').trim();
  if (!value) return '-';
  // A preset selection historically stored its price-list UUID in job_type.
  // The API now supplies job_type_name; if an older payload reaches this helper,
  // avoid presenting a raw UUID as a human-facing job type.
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) return 'Job type';

  const typeMap = {
    BANNER_PRINTING: 'Banner Printing',
    BUSINESS_CARD: 'Business Card',
    STICKER_PRINTING: 'Sticker Printing',
    POSTER_PRINTING: 'Poster Printing',
    PRODUCT_LABEL: 'Product Label',
    BOOKLET: 'Booklet',
    OTHER: 'Other',
  };

  return typeMap[value.toUpperCase()] ||
    value
      .toLowerCase()
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
};

export const getDisplayStatus = (status) => {
  const statusMap = {
    PENDING: "Pending",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    CANCELLED: "Cancelled",
    IN_DESIGN: "In-Design",
    IN_PRODUCTION: "In Production",
    COMPLETED: "Completed",
    DELIVERED: "Delivered",
  };

  return statusMap[status] || status || "Pending";
};

export const calculateJobFinance = ({
  quantity = 0,
  unit_price = 0,
  vat_enabled = false,
  vat_rate = 0.15,
  paid_amount = 0,
}) => {
  const numericQuantity = Number(quantity || 0);
  const numericUnitPrice = Number(unit_price || 0);
  const numericPaidAmount = Number(paid_amount || 0);
  const numericVatRate = vat_enabled ? Number(vat_rate || 0.15) : 0;

  const subtotal = numericQuantity * numericUnitPrice;
  const vat_amount = subtotal * numericVatRate;
  const grand_total = subtotal + vat_amount;
  const remaining_amount = Math.max(grand_total - numericPaidAmount, 0);

  return {
    subtotal,
    vat_amount,
    grand_total,
    paid_amount: numericPaidAmount,
    remaining_amount,
  };
};

// CreateJobOrder.jsx embeds human-readable fields (Customer, Contact Person,
// Phone, Email, Address, Machine, Payment Method, Payment Status, Expected
// Payment Date, Size, Notes, Job Name) as "Key: value" lines inside
// job_description, because the backend's JobOrderResponse schema doesn't
// return a customer name, a machine name, or several other display-only
// fields directly. This reads one of those lines back out.
export const readDescriptionValue = (description, key) => {
  const lines = String(description || "").split(/\r?\n/);
  const found = lines.find((line) =>
    line.toLowerCase().startsWith(`${key.toLowerCase()}:`),
  );
  return found ? found.slice(found.indexOf(":") + 1).trim() : "";
};

// Normalizes a job coming from EITHER shape into one flat UI-friendly object:
//  - the real backend (JobOrderResponse): customer_id only, no machine field,
//    pricing nested under `price: {...}`, extra display fields folded into
//    `job_description` text.
//  - the local mock/seed data (jobSeedData.js): already flat
//    (customer_name, machine_name, grand_total, subtotal, etc.) directly.
export const mapApiJobToUi = (job) => {
  const price = job.price || job.pricing || {};
  const description = job.job_description || job.description || "";

  return {
    ...job,
    id: job.id || job.job_id || job.job_number,
    job_number: job.job_number || job.jobNumber || job.id,

    job_name:
      job.job_name ||
      readDescriptionValue(description, "Job Name") ||
      job.job_type ||
      "",

    customer_name:
      job.customer_name ||
      job.customer?.full_name ||
      (typeof job.customer === "string" ? job.customer : "") ||
      readDescriptionValue(description, "Customer") ||
      "Unknown Customer",
    contact_person:
      job.contact_person || readDescriptionValue(description, "Contact Person") || "",
    phone: job.phone || readDescriptionValue(description, "Phone") || "",
    email: job.email || readDescriptionValue(description, "Email") || "",
    address: job.address || readDescriptionValue(description, "Address") || "",

    machine_name:
      job.machine_name ||
      job.machine?.machine_name ||
      (typeof job.machine === "string" ? job.machine : "") ||
      readDescriptionValue(description, "Machine") ||
      "-",

    job_status: String(job.job_status || job.status || "PENDING").toUpperCase(),

    unit_price: job.unit_price ?? price.unit_price ?? 0,
    subtotal: job.subtotal ?? price.subtotal ?? 0,
    vat_amount: job.vat_amount ?? price.vat_amount ?? 0,
    grand_total: job.grand_total ?? job.total ?? price.total_amount ?? 0,
    paid_amount: job.paid_amount ?? job.paid ?? price.paid_amount ?? 0,
    remaining_amount:
      job.remaining_amount ?? job.remaining ?? price.remaining_amount ?? 0,

    payment_status:
      job.payment_status ||
      price.payment_status ||
      readDescriptionValue(description, "Payment Status") ||
      "UNPAID",
    payment_method:
      job.payment_method ||
      price.payment_method ||
      readDescriptionValue(description, "Payment Method") ||
      "",
    expected_payment_date:
      job.expected_payment_date ||
      price.expected_payment_date ||
      readDescriptionValue(description, "Expected Payment Date") ||
      "",

    need_design:
      job.need_design ||
      (job.design_required === true
        ? "YES"
        : job.design_required === false
          ? "NO"
          : ""),
    finishing: job.finishing || job.finish || "",
    size: job.size ?? readDescriptionValue(description, "Size") ?? "",
    expected_completion_date:
      job.expected_completion_date || job.due_date || "",
    notes: job.notes || readDescriptionValue(description, "Notes") || "",
  };
};
