import axiosInstance from "../api/axiosInstance";
import ENDPOINTS from "../constants/endpoints";

const extractRecords = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.list)) return payload.list;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.results)) return payload.results;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.records)) return payload.records;
  return [];
};

const buildParams = (filters = {}) => {
  const params = {};

  if (filters.status && filters.status !== "ALL") {
    params.status = filters.status;
  }

  if (filters.search?.trim()) {
    params.search = filters.search.trim();
  }

  return params;
};

const stockAlertService = {
  async getStockAlerts(filters = {}) {
    const params = buildParams(filters);

    try {
      const response = await axiosInstance.get(ENDPOINTS.STOCK_ALERTS.LIST, {
        params,
      });
      return extractRecords(response.data);
    } catch {
      const fallbackResponse = await axiosInstance.get(
        ENDPOINTS.STOCK_ALERTS.STOCK_ITEMS,
        { params },
      );
      return extractRecords(fallbackResponse.data);
    }
  },
};

export default stockAlertService;
