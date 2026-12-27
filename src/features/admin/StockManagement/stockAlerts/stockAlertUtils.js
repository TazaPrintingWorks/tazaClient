export const STOCK_ALERT_STATUS = {
  ALL: "ALL",
  OUT_OF_STOCK: "OUT_OF_STOCK",
  LOW_STOCK: "LOW_STOCK",
  REORDER_REQUIRED: "REORDER_REQUIRED",
  NORMAL: "NORMAL",
  INACTIVE: "INACTIVE",
};

export const STOCK_ALERT_FILTERS = [
  { value: STOCK_ALERT_STATUS.ALL, label: "All Alerts" },
  { value: STOCK_ALERT_STATUS.OUT_OF_STOCK, label: "Out of Stock" },
  { value: STOCK_ALERT_STATUS.LOW_STOCK, label: "Low Stock" },
  { value: STOCK_ALERT_STATUS.REORDER_REQUIRED, label: "Reorder Required" },
  { value: STOCK_ALERT_STATUS.NORMAL, label: "Normal" },
  { value: STOCK_ALERT_STATUS.INACTIVE, label: "Inactive" },
];

export const STOCK_ALERT_LABELS = {
  OUT_OF_STOCK: "Out of Stock",
  LOW_STOCK: "Low Stock",
  REORDER_REQUIRED: "Reorder Required",
  NORMAL: "Normal",
  INACTIVE: "Inactive",
};

const toNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const normalizeStatusText = (status) =>
  String(status || "")
    .trim()
    .replaceAll("-", "_")
    .replaceAll(" ", "_")
    .toUpperCase();

export const getAvailableQuantity = (item) =>
  toNumber(
    item?.available_quantity ??
      item?.availableQuantity ??
      item?.current_stock ??
      item?.currentStock ??
      item?.stock_quantity ??
      item?.stockQuantity ??
      item?.quantity ??
      item?.qty ??
      0,
  );

export const getMinimumQuantity = (item) =>
  toNumber(
    item?.minimum_stock ??
      item?.minimumStock ??
      item?.minimum_quantity ??
      item?.minimumQuantity ??
      item?.min_quantity ??
      item?.minQuantity ??
      item?.low_stock_threshold ??
      item?.lowStockThreshold ??
      0,
  );

export const getReorderLevel = (item) =>
  toNumber(
    item?.reorder_level ??
      item?.reorderLevel ??
      item?.reorder_point ??
      item?.reorderPoint ??
      item?.reorder_quantity ??
      item?.reorderQuantity ??
      0,
  );

export const getItemName = (item) =>
  item?.item_name ??
  item?.itemName ??
  item?.stock_name ??
  item?.stockName ??
  item?.product_name ??
  item?.productName ??
  item?.name ??
  "Unnamed stock item";

export const getCategoryName = (item) =>
  item?.category_name ??
  item?.categoryName ??
  item?.category?.name ??
  item?.stock_category ??
  item?.stockCategory ??
  "-";

export const getUnitName = (item) =>
  item?.unit_name ?? item?.unitName ?? item?.unit ?? item?.measurement_unit ?? "-";

export const getUpdatedAt = (item) =>
  item?.updated_at ??
  item?.updatedAt ??
  item?.last_updated ??
  item?.lastUpdated ??
  item?.created_at ??
  item?.createdAt ??
  "-";

export const getStockAlertStatus = (item) => {
  const explicitStatus = normalizeStatusText(
    item?.alert_status ?? item?.alertStatus ?? item?.stock_status ?? item?.status,
  );

  if (
    [
      STOCK_ALERT_STATUS.OUT_OF_STOCK,
      STOCK_ALERT_STATUS.LOW_STOCK,
      STOCK_ALERT_STATUS.REORDER_REQUIRED,
      STOCK_ALERT_STATUS.NORMAL,
      STOCK_ALERT_STATUS.INACTIVE,
    ].includes(explicitStatus)
  ) {
    return explicitStatus;
  }

  if (item?.is_active === false || item?.active === false) {
    return STOCK_ALERT_STATUS.INACTIVE;
  }

  const availableQuantity = getAvailableQuantity(item);
  const minimumQuantity = getMinimumQuantity(item);
  const reorderLevel = getReorderLevel(item);

  if (availableQuantity <= 0) return STOCK_ALERT_STATUS.OUT_OF_STOCK;
  if (minimumQuantity > 0 && availableQuantity <= minimumQuantity) {
    return STOCK_ALERT_STATUS.LOW_STOCK;
  }
  if (reorderLevel > 0 && availableQuantity <= reorderLevel) {
    return STOCK_ALERT_STATUS.REORDER_REQUIRED;
  }

  return STOCK_ALERT_STATUS.NORMAL;
};

export const normalizeStockAlertRecord = (item) => {
  const status = getStockAlertStatus(item);
  const availableQuantity = getAvailableQuantity(item);
  const minimumQuantity = getMinimumQuantity(item);
  const reorderLevel = getReorderLevel(item);

  return {
    id: item?.id ?? item?.stock_id ?? item?.stockId ?? item?.item_id ?? item?.itemId,
    name: getItemName(item),
    category: getCategoryName(item),
    unit: getUnitName(item),
    availableQuantity,
    minimumQuantity,
    reorderLevel,
    status,
    statusLabel: STOCK_ALERT_LABELS[status] ?? status,
    updatedAt: getUpdatedAt(item),
    raw: item,
  };
};

export const getStockAlertStats = (records) => {
  const stats = {
    total: records.length,
    outOfStock: 0,
    lowStock: 0,
    reorderRequired: 0,
    normal: 0,
    inactive: 0,
  };

  records.forEach((record) => {
    if (record.status === STOCK_ALERT_STATUS.OUT_OF_STOCK) stats.outOfStock += 1;
    if (record.status === STOCK_ALERT_STATUS.LOW_STOCK) stats.lowStock += 1;
    if (record.status === STOCK_ALERT_STATUS.REORDER_REQUIRED) stats.reorderRequired += 1;
    if (record.status === STOCK_ALERT_STATUS.NORMAL) stats.normal += 1;
    if (record.status === STOCK_ALERT_STATUS.INACTIVE) stats.inactive += 1;
  });

  return stats;
};

export const filterStockAlerts = (records, filters) => {
  const search = filters.search.trim().toLowerCase();

  return records.filter((record) => {
    const matchesStatus =
      filters.status === STOCK_ALERT_STATUS.ALL || record.status === filters.status;

    const matchesSearch =
      !search ||
      record.name.toLowerCase().includes(search) ||
      record.category.toLowerCase().includes(search) ||
      record.statusLabel.toLowerCase().includes(search);

    return matchesStatus && matchesSearch;
  });
};
