const STORAGE_KEY = "taza.finance.catalog.v1";

export const DEFAULT_EXPENSE_CATEGORIES = [
  {
    id: "stock-bought-default",
    name: "Stock Bought",
    type: "STOCK_IN_PRICE",
    description: "Default expense category used when stock-in cost is registered.",
    systemDefault: true,
    active: true,
  },
  { id: "transport-default", name: "Transport", type: "OPERATING", description: "Delivery and transport costs", active: true },
  { id: "machine-maintenance-default", name: "Machine Maintenance", type: "OPERATING", description: "Machine service and repair costs", active: true },
];

export const DEFAULT_PAYMENT_METHODS = [
  { id: "cash-default", name: "Cash", method: "CASH", accountScope: "BOTH", accountName: "Cash", bankName: "Cash", accountNumber: "CASH", active: true },
  { id: "cbe-vat-default", name: "CBE VAT Account", method: "CBE", accountScope: "VAT", accountName: "Taza Printing Works", bankName: "CBE", accountNumber: "VAT-ACCOUNT", active: true },
  { id: "cbe-non-vat-default", name: "CBE Non-VAT Account", method: "CBE", accountScope: "NON_VAT", accountName: "Taza Printing Works", bankName: "CBE", accountNumber: "NON-VAT-ACCOUNT", active: true },
];

export const DEFAULT_PRICE_LIST = [
  { id: "poster-printing-default", itemType: "SERVICE", itemName: "Poster Printing", linkedJobType: "POSTER_PRINTING", unit: "SHEET", vatType: "VAT", unitPrice: 500, active: true },
  { id: "banner-printing-default", itemType: "SERVICE", itemName: "Banner Printing", linkedJobType: "BANNER_PRINTING", unit: "METER", vatType: "VAT", unitPrice: 350, active: true },
  { id: "business-card-default", itemType: "SERVICE", itemName: "Business Card", linkedJobType: "BUSINESS_CARD", unit: "PCS", vatType: "NON_VAT", unitPrice: 8, active: true },
];

const normalizeCatalog = (payload = {}) => ({
  priceList: Array.isArray(payload.priceList) && payload.priceList.length ? payload.priceList : DEFAULT_PRICE_LIST,
  paymentMethods: Array.isArray(payload.paymentMethods) && payload.paymentMethods.length ? payload.paymentMethods : DEFAULT_PAYMENT_METHODS,
  expenseCategories: Array.isArray(payload.expenseCategories) && payload.expenseCategories.length ? payload.expenseCategories : DEFAULT_EXPENSE_CATEGORIES,
});

export const readFinanceCatalog = () => {
  if (typeof window === "undefined") return normalizeCatalog();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return normalizeCatalog(raw ? JSON.parse(raw) : {});
  } catch {
    return normalizeCatalog();
  }
};

export const writeFinanceCatalog = (catalog) => {
  if (typeof window === "undefined") return normalizeCatalog(catalog);
  const next = normalizeCatalog(catalog);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent("idmealem:finance-catalog-updated", { detail: next }));
  return next;
};

export const addCatalogRecord = (catalog, key, record) => {
  const current = normalizeCatalog(catalog);
  const id = record.id || `${key}-${Date.now()}`;
  const next = { ...current, [key]: [{ ...record, id, active: record.active !== false }, ...(current[key] || [])] };
  return writeFinanceCatalog(next);
};

export const formatPaymentMethodLabel = (method) => {
  const scopeValue = method.accountScope || method.account_scope;
  const accountNumber = method.accountNumber || method.account_number;
  const bankName = method.bankName || method.bank_name;
  const displayMethod = method.method || method.name;
  const scope = scopeValue && scopeValue !== "BOTH" ? ` • ${String(scopeValue).replaceAll("_", "-")}` : "";
  const account = accountNumber && accountNumber !== "CASH" ? ` • ${bankName || displayMethod} ${accountNumber}` : "";
  return `${method.name || displayMethod}${scope}${account}`;
};

export const findPriceSuggestions = (catalog, { jobType, unit, vatStatus, materialUsed } = {}) => {
  const normalized = normalizeCatalog(catalog);
  const vat = String(vatStatus || "").toUpperCase();
  const item = String(materialUsed || "").toLowerCase();
  return normalized.priceList.filter((price) => {
    if (price.active === false) return false;
    const linkedJobType = price.linkedJobType || price.linked_job_type;
    const vatType = price.vatType || price.vat_type;
    const itemName = price.itemName || price.item_name;
    const matchesJob = !jobType || !linkedJobType || String(linkedJobType) === String(jobType);
    const matchesUnit = !unit || !price.unit || String(price.unit).toUpperCase() === String(unit).toUpperCase();
    const matchesVat = !vat || (vat === "VAT" ? vatType !== "NON_VAT" : vatType !== "VAT");
    const matchesMaterial = !item || !itemName || String(itemName).toLowerCase().includes(item) || item.includes(String(itemName).toLowerCase());
    return matchesJob && matchesUnit && matchesVat && matchesMaterial;
  });
};
