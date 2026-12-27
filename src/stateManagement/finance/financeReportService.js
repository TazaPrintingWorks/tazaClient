import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";

const fetchFinanceReport = async (query) => {
  const res = await axiosInstance.get(
    ENDPOINTS.FINANCE_REPORT.FINANCE_OVERVIEW(query),
  );

  return res.data;
};

export default fetchFinanceReport;
