import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";

export const fetchStockCategory = async () => {
  const response = await axiosInstance.get(
    ENDPOINTS.STOCK_REPORT.GET_STOCK_CATEGORIES,
  );
  return response.data;
};
