// Blueprint note: pricing records and payment history are intentionally separate to support multiple partial payments.
import axiosInstance from "../api/axiosInstance";
import ENDPOINTS from "../constants/endpoints";

const unwrap = (response) => response.data;

const toList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.list)) return payload.list;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
};

const normalizeQuery = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );

const pricingPaymentService = {
  async getPricing(params = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.PRICING,
      {
        params: normalizeQuery({ limit: 20, ...params }),
      },
    );
    return toList(unwrap(response));
  },

  async getPricingRaw(params = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.PRICING,
      {
        params: normalizeQuery({ limit: 20, ...params }),
      },
    );
    return unwrap(response);
  },

  async getPricingById(pricingId) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.PRICING_BY_ID(pricingId),
    );
    return unwrap(response);
  },

  async createPricing(payload) {
    const response = await axiosInstance.post(
      ENDPOINTS.PRICING_PAYMENTS.PRICING,
      payload,
    );
    return unwrap(response);
  },

  async updatePricing(pricingId, payload) {
    const response = await axiosInstance.put(
      ENDPOINTS.PRICING_PAYMENTS.PRICING_BY_ID(pricingId),
      payload,
    );
    return unwrap(response);
  },

  async receivePayment(payload) {
    const response = await axiosInstance.post(
      ENDPOINTS.PRICING_PAYMENTS.PAYMENTS,
      payload,
    );
    return unwrap(response);
  },

  // FR-PAY-004: soft-delete only. Backend recalculates paid/remaining/status
  // and writes a payment_status_history row; it never hard-deletes the row.
  async deletePayment(paymentId) {
    const response = await axiosInstance.delete(
      ENDPOINTS.PRICING_PAYMENTS.PAYMENT_BY_ID(paymentId),
    );
    return unwrap(response);
  },

  async getPaymentsByPricing(pricingId) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.PAYMENTS_BY_PRICING(pricingId),
    );
    return toList(unwrap(response));
  },

  // SRS 8 section 11: read-only payment_status_history audit trail for a
  // single pricing record. Used by PricingDetail's "Status History" tab.
  async getPaymentStatusHistory(pricingId) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.STATUS_HISTORY(pricingId),
    );
    return toList(unwrap(response));
  },

  async getPriceList(params = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.PRICE_LIST,
      { params: normalizeQuery(params) },
    );
    return toList(unwrap(response));
  },

  // FR-PL-004: suggested unit price for a selected item/service at job
  // creation. Returns null if nothing active matches -- callers should fall
  // back to letting the user type a price manually (FR-PL-005).
  async suggestUnitPrice({ itemType, itemName, linkedJobType } = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.PRICE_LIST_SUGGEST,
      {
        params: normalizeQuery({
          item_type: itemType,
          item_name: itemName,
          linked_job_type: linkedJobType,
        }),
      },
    );
    return unwrap(response);
  },

  async createPriceList(payload) {
    // SRS implementation note for the team:
    // Admin-created prices are suggestions only. Job creation still sends the
    // final typed unit_price to backend as a snapshot.
    const response = await axiosInstance.post(
      ENDPOINTS.PRICING_PAYMENTS.PRICE_LIST,
      payload,
    );
    return unwrap(response);
  },

  async updatePriceListItem(itemId, payload) {
    const response = await axiosInstance.put(
      `${ENDPOINTS.PRICING_PAYMENTS.PRICE_LIST}/${itemId}`,
      payload,
    );
    return unwrap(response);
  },

  async deletePriceListItem(itemId) {
    const response = await axiosInstance.delete(
      `${ENDPOINTS.PRICING_PAYMENTS.PRICE_LIST}/${itemId}`,
    );
    return unwrap(response);
  },

  async getPaymentAccounts(params = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.PAYMENT_ACCOUNTS,
      { params: normalizeQuery(params) },
    );
    return toList(unwrap(response));
  },

  async createPaymentAccount(payload) {
    const response = await axiosInstance.post(
      ENDPOINTS.PRICING_PAYMENTS.PAYMENT_ACCOUNTS,
      payload,
    );
    return unwrap(response);
  },

  async updatePaymentAccount(accountId, payload) {
    const response = await axiosInstance.put(
      `${ENDPOINTS.PRICING_PAYMENTS.PAYMENT_ACCOUNTS}/${accountId}`,
      payload,
    );
    return unwrap(response);
  },

  async deletePaymentAccount(accountId) {
    const response = await axiosInstance.delete(
      `${ENDPOINTS.PRICING_PAYMENTS.PAYMENT_ACCOUNTS}/${accountId}`,
    );
    return unwrap(response);
  },

  async getExpenseCategories(params = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.EXPENSE_CATEGORIES,
      { params: normalizeQuery(params) },
    );
    return toList(unwrap(response));
  },

  async createExpenseCategory(payload) {
    const response = await axiosInstance.post(
      ENDPOINTS.PRICING_PAYMENTS.EXPENSE_CATEGORIES,
      payload,
    );
    return unwrap(response);
  },

  async updateExpenseCategory(categoryId, payload) {
    const response = await axiosInstance.put(
      `${ENDPOINTS.PRICING_PAYMENTS.EXPENSE_CATEGORIES}/${categoryId}`,
      payload,
    );
    return unwrap(response);
  },

  async deleteExpenseCategory(categoryId) {
    const response = await axiosInstance.delete(
      `${ENDPOINTS.PRICING_PAYMENTS.EXPENSE_CATEGORIES}/${categoryId}`,
    );
    return unwrap(response);
  },

  async deleteExpense(expenseId) {
    const response = await axiosInstance.delete(
      `${ENDPOINTS.PRICING_PAYMENTS.EXPENSES}/${expenseId}`,
    );
    return unwrap(response);
  },

  async deletePricingRecord(pricingId) {
    const response = await axiosInstance.delete(
      ENDPOINTS.PRICING_PAYMENTS.PRICING_BY_ID(pricingId),
    );
    return unwrap(response);
  },

  async getExpenses(params = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.PRICING_PAYMENTS.EXPENSES,
      { params: normalizeQuery({ limit: 100, ...params }) },
    );
    return toList(unwrap(response));
  },

  async createExpense(payload) {
    const response = await axiosInstance.post(
      ENDPOINTS.PRICING_PAYMENTS.EXPENSES,
      payload,
    );
    return unwrap(response);
  },

  async getAllPayments(params = {}) {
    try {
      const response = await axiosInstance.get(
        ENDPOINTS.PRICING_PAYMENTS.PAYMENTS,
        {
          params: normalizeQuery({ limit: 100, ...params }),
        },
      );
      return toList(unwrap(response));
    } catch (error) {
      // Older backend branches expose only /pricing/{pricingId}/payments.
      // Keep Finance usable until the global payment-history endpoint is merged.
      if (![404, 405].includes(error?.response?.status)) throw error;
      const pricing = await this.getPricing({ limit: 100 });
      const nested = await Promise.all(
        pricing.map(async (record) => {
          try {
            const payments = await this.getPaymentsByPricing(record.id);
            return payments.map((payment) => ({
              ...payment,
              pricing_record: record,
            }));
          } catch {
            return [];
          }
        }),
      );
      return nested.flat();
    }
  },
};

export default pricingPaymentService;
