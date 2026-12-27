/**
 * Central API endpoint map.
 * Keep API paths here so components do not hard-code backend URLs.
 */
const ENDPOINTS = {
  // AUTH: {
  //   FULL_LOGIN: `${API_BASE_URL}auth/login/`,
  //   LOGIN: "/auth/login/",
  //   REGISTER: "/auth/register/",
  //   LOGOUT: "/auth/logout/",
  //   FORGOT_PASSWORD: "/auth/forgot-password",
  //   VERIFY_OTP: "/auth/verify-otp",
  //   RESET_PASSWORD: "/auth/reset-password",
  // },
  AUTH: {
    // LOGIN: "/auth/login/",
    // REGISTER: "/auth/register/",
    LOGIN: "/auth/login",
    REGISTER: "/auth/register/",
    LOGOUT: "/auth/logout/",
    FORGOT_PASSWORD: "/auth/forgot-password",
    VERIFY_OTP: "/auth/verify-otp",
    RESET_PASSWORD: "/auth/reset-password",
  },

  USERS: {
    BASE: "/employees/",
    CREATE: "/employees/",
    UPDATE: (id) => `/employees/${id}`,
    DELETE: (id) => `/employees/${id}`,
  },

  PERMISSIONS: {
    BASE: "/permissions/",
    DETAIL: (name) => `/permissions/${name}`,
    UPDATE_ROLE: (name, role) => `/permissions/${name}/roles/${role}`,
    BULK_UPDATE_ROLES: "/permissions/roles/bulk-update",
  },

  NOTIFICATIONS: {
    LIST: "/notifications/",
    UNREAD_COUNT: "/notifications/unread-count",
    MARK_AS_READ: (id) => `/notifications/${id}/read`,
    MARK_ALL_AS_READ: "/notifications/read-all",
    ARCHIVE: (id) => `/notifications/${id}/archive`,
    PREFERENCES: "/notifications/preferences",
    AUDIO_PREFERENCES: "/notifications/preferences/audio",
  },

  PROFILE: {
    BASE: "/profile/",
    UPDATE: "/profile/update/",
    PROFILE_PICTURE: "/profile/picture/",
    DELETE_PROFILE_PICTURE: "/profile/picture/",
    SEND_OTP: "/profile/send-otp/",
    CHANGE_PASSWORD: "/profile/change-password/",
  },

  CUSTOMERS: {
    // NOTE  LIST/CREATE need the trailing slash — the backend router is
    // `APIRouter(prefix="/customers")` + `@router.get("/")` / `@router.post("/")`,
    // so the real resolved path is "/customers/", not "/customers". We were
    // calling it without the slash, so FastAPI's default redirect_slashes
    // sent a 307 from "/customers" -> "/customers/", and the browser drops
    // CORS headers across that redirect for XHR/fetch — that's the exact
    // "Network Error" + "No 'Access-Control-Allow-Origin' header" combo we
    // were seeing on the Customers page, not an actual CORS config problem.
    // Same gotcha already handled for USERS.BASE and MACHINES.BASE below,
    // just wasn't applied here yet. GET_BY_ID/UPDATE/DEACTIVATE are fine as-is
    // since those backend routes don't have a trailing slash to mismatch.
    LIST: "/customers/",
    CREATE: "/customers/",
    GET_BY_ID: (id) => `/customers/${id}`,
    UPDATE: (id) => `/customers/${id}`,
    DEACTIVATE: (id) => `/customers/${id}/deactivate`,
    RESTORE: (id) => `/customers/${id}/restore`,
    DELETE: (id) => `/customers/${id}`,
    JOBS: (id) => `/customers/${id}/jobs`,
    PAYMENT_HISTORY: (id) => `/customers/${id}/payment-history`,
  },

  STOCK_CATEGORIES: {
    LIST: "/stock/categories",
    CREATE: "/stock/categories",
    GET_BY_ID: (id) => `/stock/categories/${id}`,
    UPDATE: (id) => `/stock/categories/${id}`,
    DEACTIVATE: (id) => `/stock/categories/${id}/deactivate`,
  },

  STOCK_ALERTS: {
    LIST: "/stock/alerts",
    STOCK_ITEMS: "/stock/items",
    BY_STATUS: (status) => `/stock/alerts?status=${encodeURIComponent(status)}`,
  },

  JOBS: {
    LIST: "/jobs/job-orders",
    GET_JOBS: "/jobs/job-orders",
    STATS: "/jobs/stats",
    CREATE: "/jobs/create-job-order",
    CREATE_BATCH: "/jobs/create-batch",
    UPLOAD_ATTACHMENT: "/jobs/attachment",
    GET_BY_ID: (id) => `/jobs/job-order/${id}`,
    UPDATE: (id) => `/jobs/update-job-order/${id}`,
    UPDATE_STATUS: (id) => `/jobs/update-job-order-status/${id}/status`,
    DELETE: (id) => `/jobs/delete-job-order/${id}`,
    BY_STATUS: (status) => `/jobs/update-job-order-status/${status}/status`,
    BY_CUSTOMER: (customerId) => `/jobs/customer/${customerId}`,
    BY_MACHINE: (machineId) => `/jobs/machine/${machineId}`,
  },

  MACHINES: {
    BASE: "/machines/",
    CREATE: "/machines/",
    UPDATE: (id) => `/machines/${id}`,
    DELETE: (id) => `/machines/${id}`,
    STATUS_ANALYTICS: "/machines/analytics/status-summary",
    PERFORMANCE_ANALYTICS: "/machines/analytics/performance",
  },

  PRICING_PAYMENTS: {
    PRICING: "/pricing-payments/pricing",
    PRICING_BY_ID: (pricingId) => `/pricing-payments/pricing/${pricingId}`,
    PAYMENTS: "/pricing-payments/payments",
    PAYMENT_BY_ID: (paymentId) => `/pricing-payments/payments/${paymentId}`,
    PAYMENTS_BY_PRICING: (pricingId) =>
      `/pricing-payments/pricing/${pricingId}/payments`,
    STATUS_HISTORY: (pricingId) =>
      `/pricing-payments/pricing/${pricingId}/status-history`,
    PRICE_LIST: "/pricing-payments/price-list",
    PRICE_LIST_SUGGEST: "/pricing-payments/price-list/suggest",
    PAYMENT_ACCOUNTS: "/pricing-payments/payment-accounts",
    EXPENSE_CATEGORIES: "/pricing-payments/expense-categories",
    EXPENSES: "/pricing-payments/expenses",
  },

  FINANCE_REPORT: {
    FINANCE_OVERVIEW: (query) => `/pricing-payments/finance-overview?${query}`,
  },

  STOCK_REPORT: {
    GET_METADATA: "/stock/getmetadata",
    GET_STOCK_CATEGORIES: "/stock/categories/",
    GET_INVENTORY_REPORT: (query) => `/stock/reports/stock-list?${query}`,
    GET_STOCK_MOVEMENT_HISTORY_REPORT: (query) =>
      `/stock/reports/movement-history?${query}`,
    GET_STOCK_VALUATION_REPORT: (query) =>
      `/stock/reports/stock-valuation?${query}`,
    GET_LOW_STOCK_REPORT: (query) => `/stock/reports/low-stock-alert?${query}`,
    GET_AVAILABLE_STOCK_REPORT: (query) =>
      `/stock/reports/available-stock?${query}`,
    GET_STOCK_DASHBOARD: "/stock/dashboard/full-dashboard",
  },
  DASHBOARD_REPORT: {
    BASE: "/dashboard/",
  },
  REPORTS: {
    CUSTOMER_DISTRIBUTION: "/reports/customer-distribution",
    CUSTOMER_TYPE_ANALYSIS: "/reports/customers/type-analysis",
    TOP_REVENUE_CUSTOMERS: "/reports/customers/top-revenue",
    FREQUENT_CUSTOMERS: "/reports/customers/frequent",
    DASHBOARD_STATS: "/reports/customers/dashboard/stats",
    REMINDER_LIST: "/reports/customers/reminder-list",
  },
  AUDIT_LOG: {
    GET_AUDITS: "/audit-logs/get-audit-logs",
    GET_AUDIT_ENTITY: "/audit-logs/entity-types",
    GET_AUDIT_ACTION: "/audit-logs/actions",
  },
  BACKUP: {
    REQUEST_OTP: "/backup/otp/request",
    CREATE: "/backup",
    HISTORY: "/backup/history",
    DOWNLOAD: (id) => `/backup/${id}/download`,
    RESTORE: (id) => `/backup/${id}/restore`,
  },
  ATTENDANCE: {
    SUMMARY: "/attendance/summary",
    LOGS: "/attendance/logs",
    MANUAL: "/attendance/manual",
    UPDATE_LOG: (id) => `/attendance/logs/${id}`,
    DELETE_LOG: (id) => `/attendance/logs/${id}`,
    IMPORT: "/attendance/import",
    DEVICE_PUSH: "/attendance/device/push",
    SIMULATE_PUNCH: "/attendance/simulate-punch",
    DEVICES: "/attendance/devices",
    DEVICE_BY_ID: (id) => `/attendance/devices/${id}`,
    WEBAUTHN_PUNCH: "/attendance/webauthn/punch",
    SHIFT_RULES: "/attendance/shift-rules",
    BIOMETRIC_MAPPINGS: "/attendance/biometric-mappings",
    DELETE_MAPPING: (id) => `/attendance/biometric-mappings/${id}`,
    ANALYTICS: "/attendance/analytics",
    EXPORT: "/attendance/export",
  },
};

export default ENDPOINTS;
