export const JOB_TYPE_OPTIONS = [
  "BANNER_PRINTING",
  "PRODUCT_LABEL",
  "BUSINESS_CARD",
  "BROCHURE",
  "POSTER",
  "STICKER",
];

export const UNIT_OPTIONS = ["ROLL", "PIECE", "SHEET", "BOX", "METER", "KG"];
export const PRIORITY_OPTIONS = ["low", "medium", "high"];
export const JOB_STATUS_OPTIONS = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
  "IN_DESIGN",
  "IN_PRODUCTION",
  "COMPLETED",
  "DELIVERED",
];

export const MATERIAL_OWNER_OPTIONS = [
  { value: "customer", label: "Customer" },
  { value: "company", label: "Company" },
];
export const DESIGN_REQUIRED_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];
export const VAT_OPTIONS = [
  { value: "vat", label: "VAT" },
  { value: "no_vat", label: "No VAT" },
];
export const PAYMENT_STATUS_OPTIONS = ["UNPAID", "PARTIAL", "CREDIT", "PAID"];
export const COLOR_OPTIONS = ["Full Color", "Black & White", "Spot Color"];
export const FINISH_OPTIONS = ["Lamination", "Matte", "Glossy", "None"];
export const SIZE_OPTIONS = ["A4", "A3", "A2", "A1", "Custom"];

export const VAT_RATE = 15;
