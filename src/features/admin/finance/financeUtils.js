
export const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

export const money = (value) => `ETB ${toNumber(value).toLocaleString("en-US", {minimumFractionDigits:2,maximumFractionDigits:2})}`;

export const dateText = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString();
};

export const statusText = (value) => String(value || "UNPAID").replaceAll("_", " ");

export const getPricingJobNumber = (record) =>
  record?.job_number || record?.jobNumber || record?.job?.job_number || record?.job_order_id || "-";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const getPricingJobDisplay = (record) => {
  // Team Note: pricing_records.item_name historically contains a price-list
  // UUID for some older records. The job order's job_type is the human-facing
  // value and must always win over that legacy snapshot field.
  const jobType = String(
    record?.job_type_name ||
      record?.job_type_display ||
      record?.job_type ||
      record?.price_list_item_name ||
      "",
  ).trim();
  const rawName = String(record?.job_name || "").trim();
  const jobName = UUID_RE.test(rawName) ? "" : rawName;

  if (jobType && jobName && jobType.toLowerCase() !== jobName.toLowerCase()) {
    return `${jobType} - ${jobName}`;
  }

  return jobType || jobName || getPricingJobNumber(record);
};

export const getPricingCustomer = (record) =>
  record?.customer_name || record?.customer?.full_name || record?.customer?.name || record?.customer_id || "-";

export const getVatType = (record) => (record?.vat_enabled ? "VAT" : "Non-VAT");

export const summarizePricing = (pricing = []) => {
  const result = {
    totalPriced: pricing.length,
    paid: 0,
    partial: 0,
    unpaid: 0,
    credit: 0,
    expectedIncome: 0,
    remainingBalance: 0,
  };

  pricing.forEach((record) => {
    const status = String(record.payment_status || record.status || "UNPAID").toUpperCase();
    if (status === "PAID") result.paid += 1;
    else if (status === "PARTIAL") result.partial += 1;
    else if (status === "CREDIT") result.credit += 1;
    else result.unpaid += 1;

    // SRS implementation note for the team:
    // Expected income is money still waiting to be collected, not all sales.
    // Paid jobs therefore do not inflate future-income reports.
    if (["UNPAID", "PARTIAL", "CREDIT"].includes(status)) {
      result.expectedIncome += toNumber(record.remaining_amount ?? record.remaining);
    }
    result.remainingBalance += toNumber(record.remaining_amount ?? record.remaining);
  });

  return result;
};
