export const JOB_STATUS_OPTIONS = [
  { value: "ALL", label: "All Status" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "IN_DESIGN", label: "In Design" },
  { value: "IN_PRODUCTION", label: "In Production" },
  { value: "COMPLETED", label: "Completed" },
  { value: "DELIVERED", label: "Delivered" },
];

export const JOB_FORM_STATUS_OPTIONS = JOB_STATUS_OPTIONS.filter(
  (option) => option.value !== "ALL",
);

export const PAYMENT_STATUS_OPTIONS = [
  { value: "UNPAID", label: "Unpaid" },
  { value: "PARTIAL", label: "Partial" },
  { value: "PAID", label: "Paid" },
  { value: "CREDIT", label: "Credit" },
];

export const PAYMENT_METHOD_OPTIONS = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "CBE", label: "CBE" },
  { value: "BOA", label: "BOA" },
  { value: "COOP", label: "COOP" },
  { value: "OTHER", label: "Other" },
];

export const JOB_PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
];

export const MATERIAL_OWNER_OPTIONS = [
  { value: "CUSTOMER", label: "Customer" },
  { value: "IDMEALEM", label: "Company" },
];

export const JOB_TYPE_OPTIONS = [
  { value: "BANNER_PRINTING", label: "Banner Printing" },
  { value: "BUSINESS_CARD", label: "Business Card" },
  { value: "STICKER_PRINTING", label: "Sticker Printing" },
  { value: "POSTER_PRINTING", label: "Poster Printing" },
  { value: "PRODUCT_LABEL", label: "Product Label" },
  { value: "BOOKLET", label: "Booklet" },
  { value: "OTHER", label: "Other" },
];

export const JOB_UNIT_OPTIONS = [
  { value: "PCS", label: "Pcs" },
  { value: "ROLL", label: "Roll" },
  { value: "METER", label: "Meter" },
  { value: "SHEET", label: "Sheet" },
  { value: "SET", label: "Set" },
];

export const DESIGN_REQUIRED_OPTIONS = [
  { value: "YES", label: "Yes" },
  { value: "NO", label: "No" },
];

export const MACHINE_OPTIONS = [
  { value: "Roland", label: "Roland" },
  { value: "Mimaki", label: "Mimaki" },
  { value: "Conica", label: "Conica" },
  { value: "Digital Printer", label: "Digital Printer" },
];

export const DESIGNER_OPTIONS = [
  { value: "Internal Designer", label: "Internal Designer" },
  { value: "Customer Provided", label: "Customer Provided" },
  { value: "No Designer", label: "No Designer" },
];

export const MATERIAL_OPTIONS = [
  { value: "Sticker", label: "Sticker" },
  { value: "Banner", label: "Banner" },
  { value: "Paper", label: "Paper" },
  { value: "Vinyl", label: "Vinyl" },
  { value: "Customer Material", label: "Customer Material" },
];

export const COLOR_OPTIONS = [
  { value: "Full Color", label: "Full Color" },
  { value: "Black and White", label: "Black and White" },
  { value: "Single Color", label: "Single Color" },
];

export const FINISHING_OPTIONS = [
  { value: "Cutting", label: "Cutting" },
  { value: "Lamination", label: "Lamination" },
  { value: "Binding", label: "Binding" },
  { value: "None", label: "None" },
];

export const SIZE_OPTIONS = [
  { value: "A4", label: "A4" },
  { value: "A3", label: "A3" },
  { value: "A2", label: "A2" },
  { value: "Custom", label: "Custom" },
];
