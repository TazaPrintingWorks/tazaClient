import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconEngine,
  IconPlayerPlay,
  IconClock,
  IconTool,
  IconWifiOff,
  IconPlus,
  IconHome,
  IconChevronRight,
} from "@tabler/icons-react";
import {
  selectStats,
  selectMetaData,
  setStatusFilter,
  openAddForm,
  selectMachinesLoading,
} from "@/stateManagement/slices/machine/machinesSlice";

import MachineStatCard from "./table/machineStatCard/MachineStatCard";
import MachinesFilterBar from "./table/machineFilterBar/MachinesFilterBar";
import MachinesTable from "./table/MachinesTable";
import MachinesPagination from "./table/machinePagination/MachinesPagination";
import MachineViewModal from "./table/detailViewer/MachineViewModal";
import MachineFormModal from "./form/MachineFormModal";
import MachineDeleteModal from "./delete/MachineDeleteModal";
import MachineStatusAnalytics from "./analytics/MachineStatusAnalytics";
import MachinePerformanceAnalytics from "./performance/MachinePerformanceAnalytics";

import "./Machines.css";
import Loader from "@/component/Loader/Loader";

// Two tabs: Management (table/CRUD, loads immediately) and Analytics (status +
// performance widgets, loads only once this tab is actually opened). Splitting
// these avoids firing all three machine endpoints on every page load — the
// analytics components' own useEffect fetches only run once they're mounted,
// i.e. once the person clicks into this tab.
const TABS = [
  { key: "management", label: "Machine Management" },
  { key: "analytics", label: "Machine Analytics" },
];

const MachinesPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const stats = useSelector(selectStats);
  const { status: machineStatusFilter = "" } = useSelector(selectMetaData);
  const loading = useSelector(selectMachinesLoading);
  const [activeTab, setActiveTab] = useState("management");

  const handleStatusCardClick = (statusVal) => {
    setActiveTab("management");
    dispatch(setStatusFilter(statusVal));
  };

  return (
    <div className="mp-page">
      {/* ── Header ── */}
      <div className="mp-page-header">
        <div>
          <h1 className="mp-page-title">Machines</h1>
          <nav className="mp-breadcrumb">
            <IconHome size={14} />
            <span
              role="button"
              tabIndex={0}
              style={{ cursor: "pointer" }}
              onClick={() => navigate("/dashboard")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") navigate("/dashboard");
              }}
            >
              Home
            </span>
            <IconChevronRight size={13} />
            <span className="mp-bc-current">Machines</span>
          </nav>
        </div>
        <button className="mp-btn-add" onClick={() => dispatch(openAddForm())}>
          <IconPlus size={16} stroke={2.5} />
          Add New Machine
        </button>
      </div>

      {/* ── Stats — always visible regardless of active tab ── */}
      <div className="mp-stats-row">
        <MachineStatCard
          icon={IconEngine}
          count={stats.entire}
          sublabel="All machines"
          color="var(--brand-indigo)"
          active={activeTab === "management" && !machineStatusFilter}
          onClick={() => handleStatusCardClick("")}
        />
        <MachineStatCard
          icon={IconPlayerPlay}
          count={stats.active}
          sublabel="Active machines"
          color="var(--success)"
          active={activeTab === "management" && machineStatusFilter === "active"}
          onClick={() => handleStatusCardClick("active")}
        />
        <MachineStatCard
          icon={IconClock}
          count={stats.inactive}
          sublabel="Inactive machines"
          color="#f59e0b"
          active={activeTab === "management" && machineStatusFilter === "inactive"}
          onClick={() => handleStatusCardClick("inactive")}
        />
        <MachineStatCard
          icon={IconTool}
          count={stats.maintenance}
          sublabel="Machines under maintenance"
          color="var(--brand-violet)"
          active={activeTab === "management" && machineStatusFilter === "maintenance"}
          onClick={() => handleStatusCardClick("maintenance")}
        />
        <MachineStatCard
          icon={IconWifiOff}
          count={stats.retired}
          sublabel="Retired machines"
          color="var(--error)"
          active={activeTab === "management" && machineStatusFilter === "retired"}
          onClick={() => handleStatusCardClick("retired")}
        />
      </div>

      {/* ── Tabs ── */}
      <nav className="mp-tabs" aria-label="Machine page sections">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={activeTab === tab.key ? "active" : ""}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* ── Machine Management tab ── */}
      {activeTab === "management" && (
        <div className="mp-table-card">
          <MachinesFilterBar />
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1fr)",
              overflowX: "auto",
            }}
          >
            <MachinesTable />
          </div>
          <MachinesPagination />

          {loading && <Loader />}
        </div>
      )}

      {/* ── Machine Analytics tab — only mounts (and only fetches) once opened ── */}
      {activeTab === "analytics" && (
        <div className="mp-analytics-tab">
          <MachineStatusAnalytics />
          <MachinePerformanceAnalytics />
        </div>
      )}

      {/* ── Modals ── */}
      <MachineFormModal />
      <MachineDeleteModal />
      <MachineViewModal />
    </div>
  );
};

export default MachinesPage;
