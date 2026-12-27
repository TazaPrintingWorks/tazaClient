import { formatCompactNumber } from "../../../utils/formatCompactNumber";

export const formatMoney = (value) =>
  `ETB ${formatCompactNumber(value, { decimals: 1 })}`;

export const formatNumber = (value) => formatCompactNumber(value);

export const deriveItemStatus = (item) => {
  if (!item) return "in_stock";
  if (String(item.status).toLowerCase() === "inactive") return "inactive";
  if (Number(item.available_quantity) <= 0) return "out_of_stock";
  if (item.is_low_stock) return "low_stock";
  return "in_stock";
};

export const getStatusLabel = (status) => {
  const labels = {
    in_stock: "In Stock",
    low_stock: "Low Stock",
    out_of_stock: "Out of Stock",
    inactive: "Inactive",
    active: "Active",
    IN: "Stock In",
    OUT: "Stock Out",
    ADJUSTMENT: "Adjustment",
    VAT: "VAT",
    NON_VAT: "Non-VAT",
  };
  return labels[status] || status || "Unknown";
};

export const getErrorMessage = (
  error,
  fallback = "Something went wrong. Please try again.",
) => {
  const data = error?.response?.data;
  if (!data) return error?.message || fallback;

  const detail = data.detail ?? data;
  if (typeof detail === "string") return detail;

  if (Array.isArray(detail)) {
    const messages = detail
      .map((d) => (typeof d === "string" ? d : d?.msg))
      .filter(Boolean);
    return messages.length ? messages.join(" ") : fallback;
  }

  if (typeof detail === "object" && detail !== null) {
    if (typeof detail.msg === "string") return detail.msg;
    if (typeof detail.message === "string") return detail.message;
  }

  return fallback;
};
