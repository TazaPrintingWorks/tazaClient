import { configureStore } from "@reduxjs/toolkit";

import customersReducer from "./customers/customerSlice";
import userReducer from "./slices/user/userSlice";
import machinesReducer from "../stateManagement/slices/machine/machinesSlice";
import stockReducer from "../stateManagement/slices/stockManagement/stockSlice";
import permissionsReducer from "./slices/permissions/permissionsSlice";
import stockReportReducer from "../stateManagement/stockReport/stockReportSlice";
import notificationsReducer from "../stateManagement/slices/notification/notificationSlice";
import customerReportReducer from "../stateManagement/slices/customerReport/customerReportSlice";
import financeReportReducer from "../stateManagement/finance/financeReportSlice";
import dashboardReportReducer from "../stateManagement/dashboard/dashboardSlice";
import auditLogReducer from "../stateManagement/auditLog/auditLogSlice";
import jobsReducer from "../stateManagement/jobs/jobsSlice";
import pricingReducer from "../stateManagement/pricing/pricingSlice";
import backupReducer from "../stateManagement/backup/backupSlice";

export const store = configureStore({
  reducer: {
    users: userReducer,
    customers: customersReducer,
    machines: machinesReducer,
    stock: stockReducer,
    stockReport: stockReportReducer,
    notifications: notificationsReducer,
    customerReport: customerReportReducer,
    permissions: permissionsReducer,
    financeReport: financeReportReducer,
    dashboardReport: dashboardReportReducer,
    auditLog: auditLogReducer,
    jobs: jobsReducer,
    pricing: pricingReducer,
    backup: backupReducer,
  },
});

export default store;
