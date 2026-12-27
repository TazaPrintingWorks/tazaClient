import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";

const fetchDashboardReport = async () => {
  const res = await axiosInstance.get(ENDPOINTS.DASHBOARD_REPORT.BASE);

  return res.data;
};

export default fetchDashboardReport;
