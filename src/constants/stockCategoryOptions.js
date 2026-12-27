/**
 * Stock category constants for IDMP-82.
 * These arrays keep dropdown/select values in one place so the UI does not
 * duplicate magic strings across forms, filters, and backend payloads.
 */
export const STOCK_CATEGORY_STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
];

export const DEFAULT_STOCK_CATEGORY_FORM = {
  category_name: "",
  description: "",
  status: "ACTIVE",
};
