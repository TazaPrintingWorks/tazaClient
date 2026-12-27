import { fetchMachinesAsync } from "@/stateManagement/slices/machine/machinesSlice";
import { fetchUsersAsync } from "../stateManagement/slices/user/userSlice";
import {
  // selectUnreadCount,
  fetchNotificationsAsync,
  fetchUnreadCountAsync,
} from "../stateManagement/slices/notification/notificationSlice";
import { fetchStockCategoriesAsync } from "@/stateManagement/stockReport/stockReportSlice";
import { fetchFinanceReportAsync } from "@/stateManagement/finance/financeReportSlice";
import { fetchDashboardReportAsync } from "@/stateManagement/dashboard/dashboardSlice";
import {
  fetchAuditLogAsync,
  fetchEntityAndActionAsync,
} from "@/stateManagement/auditLog/auditLogSlice";
import { fetchJobsAsync } from "@/stateManagement/jobs/jobsSlice";
import { fetchPricingAsync } from "@/stateManagement/pricing/pricingSlice";

const dispatcher = (dispatch, role = "admin") => {
  const r = String(role).toLowerCase();
  dispatch(fetchNotificationsAsync());
  dispatch(fetchUnreadCountAsync());
  if(r === "finance") {
    dispatch(fetchFinanceReportAsync());
    dispatch(fetchPricingAsync({active_only:true}));
    dispatch(fetchDashboardReportAsync());
    return;
  }
  if (r === "admin") {
    dispatch(fetchUsersAsync());
    dispatch(fetchMachinesAsync());
    dispatch(fetchAuditLogAsync());
    dispatch(fetchEntityAndActionAsync());
    dispatch(fetchFinanceReportAsync());
  }
  if (["admin", "store_keeper", "second_manager"].includes(r)) dispatch(fetchStockCategoriesAsync());
  if (["admin", "assistant", "first_manager", "second_manager"].includes(r)) {
    dispatch(fetchJobsAsync({ skip: 0, limit: 10 }));
    dispatch(fetchPricingAsync({ active_only: true }));
  }
  dispatch(fetchDashboardReportAsync());
};

export default dispatcher;
