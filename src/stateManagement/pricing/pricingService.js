import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import { buildQuery } from "@/utils/queryBuilder";

async function fetchPricing(params = {}) {
  const query = buildQuery(params);

  const response = await axiosInstance.get(
    `${ENDPOINTS.PRICING_PAYMENTS.PRICE_LIST}?${query}`,
  );

  if (!response.data) {
    let message = `Failed to load pricing data (${response.status})`;
    try {
      const body = await response.data;
      message = body?.message || body?.detail || message;
    } catch {
      // fail
    }
    throw new Error(message);
  }

  return response.data;
}
export default fetchPricing;
