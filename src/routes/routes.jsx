import { Navigate } from "react-router-dom";
import AuthLayout from "../layouts/AuthLayout";
import DashboardLayout from "../layouts/DashboardLayout";

// Route Guards
import ProtectedRoute from "./ProtectedRoute";
import PublicRoute from "./PublicRoute"; //

import LoginPage from "../pages/public/LoginPage";
import RegisterPage from "../pages/public/RegisterPage";
import ForgotPasswordPage from "../pages/public/ForgotPasswordPage";
import OtpVerificationPage from "../pages/public/OtpVerificationPage";
import ResetPasswordPage from "../pages/public/ResetPasswordPage";

import CustomersPage from "../pages/authenticated/CustomersPage";
import JobsPage from "../pages/authenticated/JobsPage";
import SettingsPage from "../pages/authenticated/SettingsPage";
import UsersPage from "../pages/authenticated/UsersPage";
import InventoryPage from "../pages/authenticated/InventoryPage";
import StockCategoryPage from "../pages/authenticated/StockCategoryPage";
import MachinesPage from "../pages/authenticated/MachinesPage";
import FinancePage from "../pages/authenticated/FinancePage";
import StockAlertsPage from "../pages/authenticated/StockAlertsPage";

import CreateCustomer from "../features/admin/customers/CreateCustomer";
import CustomerProfile from "../features/admin/customers/CustomerProfile";
import UpdateCustomer from "../features/admin/customers/UpdateCustomer";

import StockReportPage from "@/pages/authenticated/StockReportPage";

import Profile from "../features/profile/Profile";
import NotificationList from "../features/notifications/notificationList/NotificationList";
import Permissions from "../features/admin/permissions/Permissions";

import FinanceCatalogSetup from "@/features/admin/finance/FinanceCatalogSetup";
import PricingDetail from "../features/admin/finance/PricingDetail";
import InvoiceProforma from "../features/admin/finance/InvoiceProforma";
import CustomerReportPage from "@/pages/authenticated/CustomerReportPage";
import DashboardPage from "@/pages/authenticated/DashboardPage";
import AuditLogPage from "@/pages/authenticated/AuditLogPage";
import BackupPage from "@/pages/authenticated/BackupPage";
import Attendance from "@/features/admin/attendance/Attendance";
import WorkflowDesk from "@/pages/authenticated/WorkflowDesk";
import StaffDashboardHub from "@/pages/authenticated/StaffDashboardHub";
import JobReportPage from "@/pages/authenticated/JobReportPage";
import FinanceDocumentGenerator from "@/features/admin/finance/FinanceDocumentGenerator";

const routes = [
  {
    path: "/",
    element: <PublicRoute />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: "login", element: <LoginPage /> },
          { path: "register", element: <RegisterPage /> },
          { path: "forgot-password", element: <ForgotPasswordPage /> },
          { path: "otp-verification", element: <OtpVerificationPage /> },
          { path: "reset-password", element: <ResetPasswordPage /> },
        ],
      },
    ],
  },

  {
    path: "/",
    element: <DashboardLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/dashboard" replace />,
      },

      {
        element: (
          <ProtectedRoute
            allowedRoles={["admin", "assistant", "store_keeper", "finance", "first_manager", "second_manager", "designer", "operator", "print_operator", "garment_operator"]}
          />
        ),
        children: [
          { path: "dashboard", element: <DashboardPage /> },
          { path: "notifications", element: <NotificationList /> },
          {
            path: "settings",
            element: <SettingsPage />,
            children: [
              { index: true, element: <Navigate to="profile" replace /> },
              { path: "profile", element: <Profile /> },
              { path: "notifications", element: <NotificationList /> },
              {
                element: <ProtectedRoute allowedRoles={["admin"]} />,
                children: [
                  { path: "permissions", element: <Permissions /> },
                  { path: "audit-logs", element: <AuditLogPage /> },
                  { path: "backup", element: <BackupPage /> },
                ],
              },
            ],
          },
        ],
      },

      {
        element: <ProtectedRoute allowedRoles={["admin", "assistant", "store_keeper", "finance", "first_manager", "second_manager", "designer", "operator", "print_operator", "garment_operator"]} />,
        children: [{ path: "workflow", element: <WorkflowDesk /> }],
      },
      {
        element: <ProtectedRoute allowedRoles={["admin", "assistant", "first_manager", "second_manager", "designer"]} />,
        children: [{ path: "workflow/design", element: <WorkflowDesk /> }],
      },
      {
        element: <ProtectedRoute allowedRoles={["admin", "assistant", "first_manager", "second_manager", "operator", "print_operator", "garment_operator"]} />,
        children: [{ path: "workflow/sample", element: <WorkflowDesk /> }],
      },
      {
        element: <ProtectedRoute allowedRoles={["admin", "assistant", "first_manager", "second_manager", "operator", "print_operator", "garment_operator", "store_keeper"]} />,
        children: [
          { path: "workflow/production", element: <WorkflowDesk /> },
          { path: "workflow/in-production", element: <WorkflowDesk /> },
          { path: "workflow/defects", element: <WorkflowDesk /> },
        ],
      },
      {
        element: <ProtectedRoute allowedRoles={["admin", "assistant", "first_manager", "second_manager", "designer", "finance", "operator", "print_operator", "garment_operator"]} />,
        children: [
          { path: "workflow/completed", element: <WorkflowDesk /> },
          { path: "workflow/audit", element: <WorkflowDesk /> },
        ],
      },
      {
        element: <ProtectedRoute allowedRoles={["admin"]} />,
        children: [
          { path: "staff-dashboards", element: <StaffDashboardHub /> },
          { path: "staff-dashboards/:roleKey", element: <StaffDashboardHub /> },
        ],
      },
      {
        element: <ProtectedRoute allowedRoles={["admin", "assistant", "first_manager", "second_manager", "finance"]} />,
        children: [{ path: "workflow/finance", element: <WorkflowDesk /> }],
      },
      {
        element: <ProtectedRoute allowedRoles={["admin", "assistant", "first_manager", "second_manager", "finance"]} />,
        children: [{ path: "workflow/delivery", element: <WorkflowDesk /> }],
      },

      {
        element: <ProtectedRoute allowedRoles={["admin", "first_manager", "second_manager"]} />,
        children: [
          { path: "users", element: <UsersPage /> },
          { path: "attendance", element: <Attendance /> },
          // {
          //   path: "register-payment",
          //   element: <RegisterPayment />,
          // },
        ],
      },

      {
        element: <ProtectedRoute allowedRoles={["admin", "finance"]} />,
        children: [
          { path: "finance", element: <Navigate to="/reports/finance" replace /> },
          { path: "reports/finance", element: <FinancePage /> },
          { path: "finance/generate-report", element: <FinancePage /> },
          { path: "payment-pricing", element: <FinanceCatalogSetup /> },
          { path: "finance/proforma", element: <FinanceDocumentGenerator mode="proforma" /> },
          { path: "finance/invoice", element: <FinanceDocumentGenerator mode="invoice" /> },
          { path: "finance/pricing/:pricingId", element: <PricingDetail /> },
          { path: "finance/documents/:pricingId", element: <InvoiceProforma /> },
        ],
      },

      {
        element: <ProtectedRoute allowedRoles={["admin", "assistant", "first_manager", "second_manager"]} />,
        children: [
          { path: "customers", element: <CustomersPage /> },
          { path: "customers/create", element: <CreateCustomer /> },
          { path: "customers/:id", element: <CustomerProfile /> },
          { path: "customers/:id/edit", element: <UpdateCustomer /> },
          { path: "jobs", element: <JobsPage /> },
          { path: "reports/jobs", element: <JobReportPage /> },
          { path: "reports/customer", element: <CustomerReportPage /> },
        ],
      },

      {
        element: <ProtectedRoute allowedRoles={["admin", "store_keeper", "second_manager"]} />,
        children: [{ path: "machines", element: <MachinesPage /> }],
      },
      {
        element: <ProtectedRoute allowedRoles={["admin", "store_keeper"]} />,
        children: [
          { path: "inventory", element: <InventoryPage /> },
          { path: "stock-alerts", element: <StockAlertsPage /> },
          { path: "stock-categories", element: <StockCategoryPage /> },
          { path: "reports/stock", element: <StockReportPage /> },
        ],
      },
    ],
  },

  { path: "*", element: <Navigate to="/login" replace /> },
];

export default routes;
