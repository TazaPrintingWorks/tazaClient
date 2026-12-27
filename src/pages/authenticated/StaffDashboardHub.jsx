import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  IconShieldCheck,
  IconRefresh,
  IconAlertTriangle,
} from "@tabler/icons-react";
import axiosInstance from "@/api/axiosInstance";
import useAuth from "@/hooks/useAuth";
import {
  DesignerOperationsDashboard,
  FinanceOperationsDashboard,
  OperatorOperationsDashboard,
} from "@/features/admin/dashboard/Dashboard";
import StatsGrid from "@/features/admin/dashboard/components/stats/StatsGrid";
import DataTable from "@/features/admin/dashboard/components/tables/DataTable";
import RecentJobsTable from "@/features/admin/dashboard/components/tables/RecentJobsTable";
import WorkflowDesk from "@/pages/authenticated/WorkflowDesk";
import FinanceCatalogSetup from "@/features/admin/finance/FinanceCatalogSetup";
import FinanceDocumentGenerator from "@/features/admin/finance/FinanceDocumentGenerator";
import FinancePage from "@/pages/authenticated/FinancePage";
import InventoryPage from "@/pages/authenticated/InventoryPage";
import MachinesPage from "@/pages/authenticated/MachinesPage";
import StockAlertsPage from "@/pages/authenticated/StockAlertsPage";
import StockReportPage from "@/pages/authenticated/StockReportPage";
import PageHeader from "@/component/pageHeader/PageHeader";
import Loader from "@/component/Loader/Loader";
import Tooltip from "@/component/tooltip/Tooltip";
import "@/features/admin/dashboard/Dashboard.css";

const STAFF_ROLES = [
  {
    key: "finance",
    label: "Finance",
    description: "Income matrix (Garment/Printing & VAT/NVat), Action Required Jobs, Approval Queue, Proforma, Invoice, Pricing, and Reports.",
    tabs: [
      { key: "dashboard", label: "Dashboard" },
      { key: "queue", label: "New Approval Queue" },
      { key: "completed", label: "Completed Jobs" },
      { key: "pricing", label: "Price & Payment" },
      { key: "proforma", label: "Generate Proforma" },
      { key: "invoice", label: "Generate Invoice" },
      { key: "report", label: "Report" },
    ],
  },
  {
    key: "print_operator",
    label: "Operator (Printing)",
    description: "2nd floor printing dashboard, production queue, active work, completed jobs, defects, and audit log.",
    tabs: [
      { key: "dashboard", label: "Dashboard" },
      { key: "production", label: "New Production Queue" },
      { key: "in-production", label: "In Production" },
      { key: "completed", label: "Completed" },
      { key: "defects", label: "Report Defects" },
      { key: "audit", label: "Audit log" },
    ],
  },
  {
    key: "garment_operator",
    label: "Operator (Garment)",
    description: "6th floor garment dashboard, production queue, active work, completed jobs, defects, and audit log.",
    tabs: [
      { key: "dashboard", label: "Dashboard" },
      { key: "production", label: "New Production Queue" },
      { key: "in-production", label: "In Production" },
      { key: "completed", label: "Completed" },
      { key: "defects", label: "Report Defects" },
      { key: "audit", label: "Audit log" },
    ],
  },
  {
    key: "operator",
    label: "Operator (All Floors)",
    description: "Combined printing and garment operator dashboard, queue, active work, completed jobs, defects, and audit log.",
    tabs: [
      { key: "dashboard", label: "Dashboard" },
      { key: "production", label: "New Production Queue" },
      { key: "in-production", label: "In Production" },
      { key: "completed", label: "Completed" },
      { key: "defects", label: "Report Defects" },
      { key: "audit", label: "Audit log" },
    ],
  },
  {
    key: "designer",
    label: "Designer",
    description: "Designer dashboard, Design Queue (Sample/Mass/Waiting/In Review), and Completed designs.",
    tabs: [
      { key: "dashboard", label: "Dashboard" },
      { key: "design", label: "Design Queue" },
      { key: "completed", label: "Completed" },
    ],
  },
  {
    key: "assistant",
    label: "Assistant",
    description: "Assistant floor work monitor and active Work Centre pipeline.",
    tabs: [
      { key: "dashboard", label: "Dashboard" },
      { key: "overview", label: "Work Centre" },
    ],
  },
  {
    key: "store_keeper",
    label: "Storekeeper",
    description: "Inventory totals, machines, low stock / out-of-stock alerts, Stock & Inventory management, and Stock Report.",
    tabs: [
      { key: "dashboard", label: "Dashboard" },
      { key: "machines", label: "Machines" },
      { key: "inventory", label: "Stock & Inventory" },
      { key: "alerts", label: "Low Stock Alerts" },
      { key: "stock-report", label: "Stock Report" },
    ],
  },
];

const formatDateShort = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
};

export default function StaffDashboardHub() {
  const navigate = useNavigate();
  const { roleKey: urlRoleKey } = useParams();
  const { user } = useAuth();

  const selectedRole = useMemo(() => {
    const found = STAFF_ROLES.find((item) => item.key === urlRoleKey);
    return found ? found.key : "finance";
  }, [urlRoleKey]);

  const [activeTabState, setActiveTabState] = useState({ role: selectedRole, tab: "dashboard" });
  const activeTab = activeTabState.role === selectedRole ? activeTabState.tab : "dashboard";
  const setActiveTab = (tab) => setActiveTabState({ role: selectedRole, tab });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const activeConfig = STAFF_ROLES.find((item) => item.key === selectedRole) || STAFF_ROLES[0];
  const validTab = activeConfig.tabs.some((t) => t.key === activeTab) ? activeTab : "dashboard";

  const loadRoleDashboard = useCallback(async (roleKey) => {
    setLoading(true);
    setError("");
    try {
      const response = await axiosInstance.get("/dashboard/", {
        params: { asRole: roleKey },
        headers: { "X-Staff-Dashboard-View": roleKey },
      });
      setData(response.data);
    } catch (err) {
      setError(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          "Could not load staff dashboard view.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem("taza_staff_dashboard_view", selectedRole);
    } catch {
      // Ignore storage errors.
    }

    let active = true;
    axiosInstance
      .get("/dashboard/", {
        params: { asRole: selectedRole },
        headers: { "X-Staff-Dashboard-View": selectedRole },
      })
      .then((response) => {
        if (!active) return;
        setData(response.data);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err?.response?.data?.detail ||
            err?.response?.data?.message ||
            "Could not load staff dashboard view.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedRole]);

  useEffect(() => () => {
    try {
      sessionStorage.removeItem("taza_staff_dashboard_view");
    } catch {
      // Ignore storage cleanup errors.
    }
  }, []);

  const handleSelectRole = (nextRoleKey) => {
    setActiveTabState({ role: nextRoleKey, tab: "dashboard" });
    navigate(`/staff-dashboards/${nextRoleKey}`, { replace: true });
  };

  const cards = data?.cards || {};
  const table = data?.tables || {};

  const stockColumns = [
    { key: "item_name", label: "Item" },
    { key: "available_quantity", label: "Available", align: "right" },
    { key: "minimum_stock_level", label: "Min. Level", align: "right" },
    {
      key: "stock_status",
      label: "Status",
      render: (row) => <span className="status-pill">{row.stock_status}</span>,
    },
  ];

  const movementColumns = [
    { key: "item_name", label: "Item" },
    {
      key: "movement_type",
      label: "Type",
      render: (row) => (
        <span className={`status-pill ${String(row.movement_type || "").toLowerCase()}`}>
          {String(row.movement_type || "").toUpperCase()}
        </span>
      ),
    },
    { key: "quantity", label: "Qty", align: "right" },
    { key: "unit", label: "Unit" },
    { key: "movement_date", label: "Date", render: (row) => formatDateShort(row.movement_date) },
  ];

  const renderRoleDashboardOverview = () => {
    if (loading && !data) return <Loader />;
    if (!data) return null;

    if (selectedRole === "finance") {
      return (
        <FinanceOperationsDashboard
          embedded
          user={user}
          data={data}
          loading={false}
          onRefresh={() => loadRoleDashboard(selectedRole)}
        />
      );
    }

    if (selectedRole === "designer") {
      return (
        <DesignerOperationsDashboard
          embedded
          user={user}
          data={data}
          loading={false}
          onRefresh={() => loadRoleDashboard(selectedRole)}
        />
      );
    }

    if (["operator", "print_operator", "garment_operator"].includes(selectedRole)) {
      return (
        <OperatorOperationsDashboard
          embedded
          role={selectedRole}
          user={user}
          data={data}
          loading={false}
          onRefresh={() => loadRoleDashboard(selectedRole)}
        />
      );
    }

    if (selectedRole === "store_keeper") {
      return (
        <>
          <StatsGrid cards={cards} role={selectedRole} />
          <div className="tables-grid">
            <DataTable
              title="Low Stock Alerts"
              items={table?.low_stock_alerts ?? []}
              columns={stockColumns}
              rowKey="item_code"
              emptyMessage="All stock levels are healthy."
            />
            <DataTable
              title="Recent Stock Movements"
              items={table?.recent_movements ?? []}
              columns={movementColumns}
              rowKey={(row, idx) => `${row.item_code}-${row.movement_date}-${idx}`}
              emptyMessage="No recent stock movements."
            />
          </div>
        </>
      );
    }

    return (
      <>
        <StatsGrid cards={cards} role={selectedRole} />
        <div className="tables-grid">
          <RecentJobsTable jobs={table?.recent_jobs ?? []} title="Assistant Work Queue" />
        </div>
      </>
    );
  };

  const renderActiveTabContent = () => {
    if (validTab === "dashboard") return renderRoleDashboardOverview();

    if (selectedRole === "finance") {
      if (validTab === "queue") return <WorkflowDesk embedded sectionOverride="finance" />;
      if (validTab === "completed") return <WorkflowDesk embedded sectionOverride="completed" roleOverride="finance" />;
      if (validTab === "pricing") return <FinanceCatalogSetup embedded />;
      if (validTab === "proforma") return <FinanceDocumentGenerator mode="proforma" embedded />;
      if (validTab === "invoice") return <FinanceDocumentGenerator mode="invoice" embedded />;
      if (validTab === "report") return <FinancePage />;
    }

    if (["print_operator", "garment_operator", "operator"].includes(selectedRole)) {
      if (validTab === "production") return <WorkflowDesk embedded sectionOverride="production" roleOverride={selectedRole} />;
      if (validTab === "in-production") return <WorkflowDesk embedded sectionOverride="in-production" roleOverride={selectedRole} />;
      if (validTab === "completed") return <WorkflowDesk embedded sectionOverride="completed" roleOverride={selectedRole} />;
      if (validTab === "defects") return <WorkflowDesk embedded sectionOverride="defects" roleOverride={selectedRole} />;
      if (validTab === "audit") return <WorkflowDesk embedded sectionOverride="audit" roleOverride={selectedRole} />;
    }

    if (selectedRole === "designer") {
      if (validTab === "design") return <WorkflowDesk embedded sectionOverride="design" roleOverride="designer" />;
      if (validTab === "completed") return <WorkflowDesk embedded sectionOverride="completed" roleOverride="designer" />;
    }

    if (selectedRole === "assistant") {
      if (validTab === "overview") return <WorkflowDesk embedded sectionOverride="overview" roleOverride="assistant" />;
    }

    if (selectedRole === "store_keeper") {
      if (validTab === "machines") return <MachinesPage />;
      if (validTab === "inventory") return <InventoryPage />;
      if (validTab === "alerts") return <StockAlertsPage />;
      if (validTab === "stock-report") return <StockReportPage />;
    }

    return renderRoleDashboardOverview();
  };

  return (
    <div className="dashboard page-loader-host" style={{ paddingBottom: 24 }}>
      <PageHeader
        title={`${activeConfig.label} Workspace`}
        subtitle={activeConfig.description}
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Staff Dashboard", href: "/staff-dashboards/finance" },
          activeConfig.label,
        ]}
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select
              aria-label="Select staff role"
              value={selectedRole}
              onChange={(e) => handleSelectRole(e.target.value)}
              style={{
                height: 36,
                padding: "0 12px",
                borderRadius: 8,
                border: "1px solid #d4d4d8",
                background: "#ffffff",
                fontSize: 13,
                fontWeight: 600,
                color: "#111111",
              }}
            >
              {STAFF_ROLES.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
            <Tooltip content={`Reload ${activeConfig.label} dashboard data`} position="left">
              <button
                type="button"
                className="dashboard-shortcut-btn"
                onClick={() => loadRoleDashboard(selectedRole)}
                disabled={loading}
              >
                <IconRefresh size={15} />
                <span>Refresh</span>
              </button>
            </Tooltip>
          </div>
        }
      />

      <div
        role="status"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "11px 14px",
          borderRadius: 10,
          border: "1px solid #e4e4e7",
          background: "#fafafa",
          fontSize: 12.5,
          color: "#111111",
        }}
      >
        <IconShieldCheck size={18} style={{ flexShrink: 0 }} />
        <span>
          <strong>Admin Audit Attribution Active:</strong> Signed in as{" "}
          <strong>{user?.name || user?.email || "Admin"}</strong> (<code>{user?.role || "admin"}</code>).
          Acting in <strong>{activeConfig.label}</strong> — every action is recorded explicitly under your Admin name and role.
        </span>
      </div>

      {/* Staff role pages rendered as clean tabs matching the selected staff sidebar */}
      <div className="tw-tabs-bar" role="tablist" aria-label={`${activeConfig.label} workspace pages`}>
        {activeConfig.tabs.map((tab) => {
          const active = tab.key === validTab;
          return (
            <Tooltip key={tab.key} content={`Switch to ${tab.label}`} position="top">
              <button
                type="button"
                role="tab"
                aria-selected={active}
                className={`tw-tab-btn${active ? " is-active" : ""}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </button>
            </Tooltip>
          );
        })}
      </div>

      {error && (
        <div className="dashboard-error-banner">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <IconAlertTriangle size={16} />
            {error}
          </span>
          <button
            type="button"
            className="alert-open-btn"
            onClick={() => loadRoleDashboard(selectedRole)}
          >
            Retry
          </button>
        </div>
      )}

      {renderActiveTabContent()}
    </div>
  );
}
