// IDMP-87: Stock Management (Inventory + Stock Category) endpoints.
// Imported directly by services/stockManagementService.js as `STOCK` —
// no merge into the shared ENDPOINTS export needed or expected.
//
// Paths below are copied 1:1 from the FastAPI routers:
//   - stock_item_router        -> prefix "/stock/items"
//   - stock_category_router    -> prefix "/stock/categories"
//   - stock_movement_router    -> prefix "/stock-movement"
//   - stock_dashboard_router   -> prefix "/stock/dashboard"
// If backend ever renames a prefix, this is the ONLY place we need to touch.

const STOCK = {
  ITEMS: {
    LIST: "/stock/items/", // GET  ?item_name=&category_id=&vat_type=&status=&low_stock_only=&skip=&limit=
    CREATE: "/stock/items/", // POST
    DETAIL: (id) => `/stock/items/${id}`, // GET
    UPDATE: (id) => `/stock/items/${id}`, // PATCH
    DELETE: (id) => `/stock/items/${id}`, // DELETE (soft delete, blocked if qty > 0)
    MOVEMENTS: (id) => `/stock/items/${id}/movements`, // GET, ?skip=&limit=
  },

  CATEGORIES: {
    LIST: "/stock/categories/", // GET ?include_inactive=true|false
    CREATE: "/stock/categories/", // POST
    DETAIL: (id) => `/stock/categories/${id}`, // GET
    UPDATE: (id) => `/stock/categories/${id}`, // PATCH
    DEACTIVATE: (id) => `/stock/categories/${id}/deactivate`, // PATCH (soft delete only, per backend note)
  },

  MOVEMENTS: {
    STOCK_IN: "/stock-movement/stock-in", // POST
    STOCK_OUT: "/stock-movement/stock-out", // POST
    ADJUSTMENT: "/stock-movement/adjustment", // POST
    UPDATE: (id) => `/stock-movement/movements/${id}`, // PATCH
    DELETE: (id) => `/stock-movement/movements/${id}`, // DELETE
    HISTORY: "/stock-movement/movement-histories", // GET ?item_id=&category_id=&movement_type=&purpose=&related_job_id=&date_from=&date_to=&registered_by=&skip=&limit=
    PURPOSE_SUGGESTIONS: "/stock-movement/purpose-suggestions", // GET
  },

  DASHBOARD: {
    CARDS: "/stock/dashboard/cards", // GET
    LOW_STOCK: "/stock/dashboard/low-stock-alerts", // GET
    RECENT_MOVEMENTS: "/stock/dashboard/recent-movements", // GET ?limit=
    MOST_USED: "/stock/dashboard/most-used-items", // GET ?limit=
    REORDER: "/stock/dashboard/items-reorder-required", // GET ?limit=
    FULL: "/stock/dashboard/full-dashboard", // GET
  },
};

export default STOCK;

// Usage:
//   import STOCK from "../../../../constants/stockEndpoints";
//   STOCK.ITEMS.LIST
