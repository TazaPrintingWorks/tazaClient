import axiosInstance from "../api/axiosInstance";
import ENDPOINTS from "../constants/endpoints";

function getParams({ level, parent, startDate, endDate }) {
  const params = {};
  if (level) params.level = level;
  if (parent) params.parent = parent;
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  return params;
}

const reportsService = {
  async getCustomerDistribution({ level, parent, startDate, endDate } = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.REPORTS.CUSTOMER_DISTRIBUTION,
      { params: getParams({ level, parent, startDate, endDate }) },
    );
    return response.data;
  },

  async getCustomerTypeAnalysis({ startDate, endDate } = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.REPORTS.CUSTOMER_TYPE_ANALYSIS,
      { params: getParams({ startDate, endDate }) },
    );
    return response.data;
  },

  async getTopRevenueCustomers({ startDate, endDate } = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.REPORTS.TOP_REVENUE_CUSTOMERS,
      { params: getParams({ startDate, endDate }) },
    );
    return response.data;
  },

  async getFrequentCustomers({ startDate, endDate } = {}) {
    const response = await axiosInstance.get(
      ENDPOINTS.REPORTS.FREQUENT_CUSTOMERS,
      { params: getParams({ startDate, endDate }) },
    );
    return response.data;
  },

  async getDashboardStats() {
    const response = await axiosInstance.get(ENDPOINTS.REPORTS.DASHBOARD_STATS);
    return response.data;
  },

  async getReminderList({ limit } = {}) {
    const params = {};
    if (limit) params.limit = limit;
    const response = await axiosInstance.get(ENDPOINTS.REPORTS.REMINDER_LIST, {
      params,
    });
    return response.data;
  },
};

export default reportsService;
