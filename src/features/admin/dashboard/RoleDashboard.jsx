import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { IconBriefcase, IconPackage, IconAlertTriangle, IconCircleCheck, IconClock, IconX, IconArrowDown, IconArrowUp } from "@tabler/icons-react";
import axiosInstance from "@/api/axiosInstance";
import PageHeader from "@/component/pageHeader/PageHeader";
import Loader from "@/component/Loader/Loader";
import { formatCompactNumber } from "@/utils/formatCompactNumber";
import "./RoleDashboard.css";

const getRoleStatDestination = (label = "", propTo) => {
  if (propTo) return propTo;
  const text = String(label).toLowerCase();
  if (text.includes("pending")) return "/jobs?status=PENDING";
  if (text.includes("approved")) return "/jobs?status=APPROVED";
  if (text.includes("in design")) return "/jobs?status=IN_DESIGN";
  if (text.includes("in production")) return "/jobs?status=IN_PRODUCTION";
  if (text.includes("completed")) return "/jobs?status=COMPLETED";
  if (text.includes("rejected")) return "/jobs?status=REJECTED";
  if (text.includes("overdue") || text.includes("total jobs")) return "/jobs";
  if (text.includes("low stock") || text.includes("out of stock")) return "/stock-alerts";
  if (text.includes("stock in")) return "/inventory?tab=stock-in";
  if (text.includes("stock out")) return "/inventory?tab=stock-out";
  if (text.includes("item")) return "/inventory?tab=items";
  return null;
};

const Stat = ({ icon: Icon, value, label, color, to }) => {
  const navigate = useNavigate();
  const target = getRoleStatDestination(label, to);
  const handleKeyDown = (e) => {
    if (!target) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      navigate(target);
    }
  };
  return (
    <article
      className={`role-stat-card${target ? " role-stat-card--clickable" : ""}`}
      role={target ? "button" : undefined}
      tabIndex={target ? 0 : undefined}
      onClick={target ? () => navigate(target) : undefined}
      onKeyDown={target ? handleKeyDown : undefined}
    >
      <div className="role-stat-icon" style={{ color }}><Icon size={22} stroke={1.8} /></div>
      <div className="role-stat-copy"><strong>{formatCompactNumber(value)}</strong><span>{label}</span></div>
    </article>
  );
};

const statusLabel = (value) => String(value || "").replaceAll("_", " ");

export default function RoleDashboard({ role }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.resolve()
      .then(() => {
        if (!cancelled) setLoading(true);
        return axiosInstance.get("/dashboard/");
      })
      .then((response) => { if (!cancelled) setData(response.data); })
      .catch((err) => { if (!cancelled) setError(err.response?.data?.detail || "Could not load dashboard."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [role]);

  const cards = data?.cards || {};
  const tables = data?.tables || {};
  const assistant = role === "assistant";

  if (loading && !data) return <><PageHeader title="Dashboard" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }]} /><Loader /></>;
  if (error && !data) return <div className="role-dashboard"><PageHeader title="Dashboard" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }]} /><div className="role-empty">{error}</div></div>;

  return (
    <div className="role-dashboard">
      {loading && <Loader />}
      <PageHeader title="Dashboard" breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }]} />
      {assistant ? (
        <>
          <div className="role-stats-grid">
            <Stat icon={IconBriefcase} value={cards.total_jobs} label="Total Jobs" color="var(--brand-indigo)" />
            <Stat icon={IconClock} value={cards.pending_jobs} label="Pending Jobs" color="#f59e0b" />
            <Stat icon={IconCircleCheck} value={cards.approved_jobs} label="Approved Jobs" color="var(--success)" />
            <Stat icon={IconBriefcase} value={cards.in_design_jobs} label="In Design" color="#6366f1" />
            <Stat icon={IconPackage} value={cards.in_production_jobs} label="In Production" color="#8b5cf6" />
            <Stat icon={IconCircleCheck} value={cards.completed_jobs} label="Completed Jobs" color="var(--success)" />
            <Stat icon={IconX} value={cards.rejected_jobs} label="Rejected Jobs" color="var(--error)" />
            <Stat icon={IconAlertTriangle} value={cards.overdue_jobs} label="Overdue Jobs" color="#f97316" />
          </div>
          <section className="role-panel">
            <div className="role-panel-head"><div><h2>Recent Jobs</h2><p>Job activity and status for assistant work.</p></div></div>
            <RoleTable rows={tables.recent_jobs || []} columns={["job_number","job_type","customer_name","job_status","due_date"]} labels={["Job Number","Job Type","Customer","Status","Due Date"]} />
          </section>
        </>
      ) : (
        <>
          <div className="role-stats-grid">
            <Stat icon={IconPackage} value={cards.total_items} label="Total Items" color="var(--brand-indigo)" />
            <Stat icon={IconCircleCheck} value={cards.available_items ?? cards.total_items} label="Available Items" color="var(--success)" />
            <Stat icon={IconAlertTriangle} value={cards.low_stock_items} label="Low Stock" color="#f59e0b" />
            <Stat icon={IconX} value={cards.out_of_stock_count} label="Out of Stock" color="var(--error)" />
            <Stat icon={IconArrowDown} value={cards.today_stock_in} label="Today's Stock In" color="var(--success)" />
            <Stat icon={IconArrowUp} value={cards.today_stock_out} label="Today's Stock Out" color="#f97316" />
          </div>
          <section className="role-panel">
            <div className="role-panel-head"><div><h2>Recent Stock Movements</h2><p>Inventory ledger activity.</p></div></div>
            <RoleTable rows={tables.recent_movements || []} columns={["movement_date","item_name","movement_type","quantity","unit"]} labels={["Date","Item","Type","Quantity","Unit"]} />
          </section>
          <section className="role-panel">
            <div className="role-panel-head"><div><h2>Low Stock Alerts</h2><p>Items at or below minimum stock level.</p></div></div>
            <RoleTable rows={tables.low_stock_alerts || []} columns={["item_name","available_quantity","minimum_stock_level","unit"]} labels={["Item","Available","Minimum","Unit"]} />
          </section>
        </>
      )}
    </div>
  );
}

function RoleTable({ rows, columns, labels }) {
  if (!rows.length) return <div className="role-empty">No data available.</div>;
  return <div className="role-table-scroll"><table className="role-table"><thead><tr>{labels.map((label) => <th key={label}>{label}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={row.id || row.job_id || `${index}-${row.item_name || "row"}`}>{columns.map((key) => <td key={key}>{key === "job_status" ? <span className="role-status">{statusLabel(row[key])}</span> : key === "movement_date" || key === "due_date" ? (row[key] ? new Date(row[key]).toLocaleDateString() : "-") : key === "quantity" || key === "available_quantity" || key === "minimum_stock_level" ? formatCompactNumber(row[key]) : (row[key] ?? "-")}</td>)}</tr>)}</tbody></table></div>;
}
