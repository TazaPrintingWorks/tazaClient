import { formatCompactNumber } from "../../../utils/formatCompactNumber";

export const formatMoney = (value) =>
  `ETB ${formatCompactNumber(value, { decimals: 1 })}`;

export const formatNumber = (value) => formatCompactNumber(value);

export const normalizeText = (value) => String(value || "").toLowerCase().trim();

export const calculateAvailableQuantity = (itemId, movements = []) => {
  return movements.reduce((total, movement) => {
    if (movement.stock_item_id !== itemId) return total;

    const quantity = Number(movement.quantity || 0);
    if (movement.movement_type === "IN") return total + quantity;
    if (movement.movement_type === "OUT") return total - quantity;
    if (movement.movement_type === "ADJUSTMENT") return total + quantity;

    return total;
  }, 0);
};

export const calculateAverageUnitCost = (itemId, movements = []) => {
  const inMovements = movements.filter(
    (movement) =>
      movement.stock_item_id === itemId &&
      movement.movement_type === "IN" &&
      Number(movement.quantity) > 0,
  );

  const totalQty = inMovements.reduce((sum, m) => sum + Number(m.quantity || 0), 0);
  const totalCost = inMovements.reduce((sum, m) => sum + Number(m.total_cost || 0), 0);

  if (!totalQty) return 0;
  return Number((totalCost / totalQty).toFixed(2));
};

export const getStockStatus = (item, availableQty) => {
  const qty = Number(availableQty || 0);
  const minimum = Number(item.minimum_stock_level || 0);

  if (!item.is_active) return "inactive";
  if (qty <= 0) return "out_of_stock";
  if (qty <= minimum) return "low_stock";
  return "in_stock";
};

export const enrichStockItems = (items = [], movements = []) => {
  return items.map((item) => {
    const available_quantity = calculateAvailableQuantity(item.id, movements);
    const average_unit_cost = calculateAverageUnitCost(item.id, movements);
    const stock_value = Number((available_quantity * average_unit_cost).toFixed(2));

    return {
      ...item,
      available_quantity,
      average_unit_cost,
      stock_value,
      status: getStockStatus(item, available_quantity),
    };
  });
};

export const calculateStockStats = (items = [], movements = []) => {
  const enriched = enrichStockItems(items, movements);
  const totalStockValue = enriched.reduce((sum, item) => sum + Number(item.stock_value || 0), 0);
  const stockInToday = movements.filter((m) => m.movement_type === "IN").length;
  const stockOutToday = movements.filter((m) => m.movement_type === "OUT").length;

  return {
    totalItems: enriched.length,
    inStock: enriched.filter((item) => item.status === "in_stock").length,
    lowStock: enriched.filter((item) => item.status === "low_stock").length,
    outOfStock: enriched.filter((item) => item.status === "out_of_stock").length,
    inactive: enriched.filter((item) => item.status === "inactive").length,
    totalStockValue,
    totalMovements: movements.length,
    stockInToday,
    stockOutToday,
  };
};

export const getStatusLabel = (status) => {
  const labels = {
    in_stock: "In Stock",
    low_stock: "Low Stock",
    out_of_stock: "Out of Stock",
    inactive: "Inactive",
    IN: "Stock In",
    OUT: "Stock Out",
    ADJUSTMENT: "Adjustment",
    VAT: "VAT",
    NON_VAT: "Non-VAT",
  };

  return labels[status] || status || "Unknown";
};

export const filterStockItems = (items = [], filters = {}) => {
  const query = normalizeText(filters.query);
  const category = filters.category || "all";
  const status = filters.status || "all";
  const vatType = filters.vatType || "all";

  return items.filter((item) => {
    const matchesQuery =
      !query ||
      normalizeText(item.item_name).includes(query) ||
      normalizeText(item.item_code).includes(query) ||
      normalizeText(item.category_name).includes(query) ||
      normalizeText(item.location).includes(query);

    const matchesCategory = category === "all" || item.category_id === category;
    const matchesStatus = status === "all" || item.status === status;
    const matchesVat = vatType === "all" || item.vat_type === vatType;

    return matchesQuery && matchesCategory && matchesStatus && matchesVat;
  });
};

export const filterMovements = (movements = [], filters = {}) => {
  const query = normalizeText(filters.query);
  const movementType = filters.movementType || "all";
  const purpose = filters.purpose || "all";

  return movements.filter((movement) => {
    const matchesQuery =
      !query ||
      normalizeText(movement.item_name).includes(query) ||
      normalizeText(movement.item_code).includes(query) ||
      normalizeText(movement.related_job_id).includes(query) ||
      normalizeText(movement.registered_by).includes(query);

    const matchesType = movementType === "all" || movement.movement_type === movementType;
    const matchesPurpose = purpose === "all" || movement.purpose === purpose;

    return matchesQuery && matchesType && matchesPurpose;
  });
};

export const createId = (prefix) => `${prefix}-${Date.now().toString().slice(-6)}`;
