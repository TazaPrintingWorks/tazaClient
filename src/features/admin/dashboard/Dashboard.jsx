import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  IconLayoutKanban,
  IconPalette,
  IconPrinter,
  IconBriefcase,
  IconPackage,
  IconAlertTriangle,
  IconWallet,
  IconTruckDelivery,
  IconClipboardList,
  IconClipboardCheck,
  IconBuildingFactory2,
  IconCalendarEvent,
  IconClock,
  IconCircleCheck,
  IconActivity,
  IconArrowsSort,
  IconArrowUp,
  IconArrowDown,
  IconX,
  IconFileInvoice,
  IconTruck,
} from "@tabler/icons-react";
import useAuth from "@/hooks/useAuth";
import useTranslation from "@/hooks/useTranslation";
import axiosInstance from "@/api/axiosInstance";
import { useToast } from "@/hooks/useToast";
import {
  fetchDashboardReportAsync,
  selectDashboardReportData,
  selectDashboardReportError,
  selectDashboardReportLoading,
} from "@/stateManagement/dashboard/dashboardSlice";
import PageHeader from "@/component/pageHeader/PageHeader";
import Loader from "@/component/Loader/Loader";
import PaginationBar from "@/component/pagination/pagination";
import Tooltip from "@/component/tooltip/Tooltip";
import useInitialPageLoader from "@/hooks/useInitialPageLoader";
import StatsGrid from "./components/stats/StatsGrid";
import RecentJobsTable from "./components/tables/RecentJobsTable";
import DataTable from "./components/tables/DataTable";
import { formatETB, statusToClass } from "./utils/format";
import "./Dashboard.css";

const MANAGER_ROLES = new Set(["admin", "first_manager", "second_manager"]);
const OPERATOR_ROLES = new Set(["operator", "print_operator", "garment_operator"]);

const ROLE_TITLES = {
  admin: "Admin",
  first_manager: "First Manager",
  second_manager: "Second Manager",
  operator: "Operator",
  print_operator: "Printing Operator",
  garment_operator: "Garment Operator",
};

const ROLE_SUBTITLES = {
  designer: "Assigned artwork tasks, revisions, and upcoming design deadlines.",
  assistant: "Floor monitor, active job progress, and priority alerts.",
  assistant_supervisor: "Department floor load, active work, and escalation alerts.",
  store_keeper: "Inventory levels, low stock alerts, and recent stock movements.",
  finance: "Finance pending jobs, due invoices, and payment holds.",
};

const ROLE_SHORTCUTS = {
  designer: [
    { label: "Design Queue", to: "/workflow/design", icon: IconPalette, primary: true },
    { label: "Completed Designs", to: "/workflow/completed", icon: IconCircleCheck },
  ],
  assistant: [
    { label: "Work Centre", to: "/workflow", icon: IconLayoutKanban, primary: true },
    { label: "Production Queue", to: "/workflow/production", icon: IconPrinter },
    { label: "Job Orders", to: "/jobs", icon: IconBriefcase },
  ],
  assistant_supervisor: [
    { label: "Work Centre", to: "/workflow", icon: IconLayoutKanban, primary: true },
    { label: "Production Queue", to: "/workflow/production", icon: IconPrinter },
  ],
  store_keeper: [
    { label: "Stock & Inventory", to: "/inventory", icon: IconPackage, primary: true },
    { label: "Stock Alerts", to: "/stock-alerts", icon: IconAlertTriangle },
    { label: "Production Queue", to: "/workflow/production", icon: IconPrinter },
  ],
  finance: [
    { label: "Finance Desk", to: "/workflow/finance", icon: IconWallet, primary: true },
    { label: "Delivery Clearance", to: "/workflow/delivery", icon: IconTruckDelivery },
    { label: "Pricing & Payment", to: "/payment-pricing", icon: IconBriefcase },
  ],
};

const WAITING_REASONS = [
  ["ACTIVE_MACHINERY_OCCUPIED", "Active machinery occupied"],
  ["PRE_PRODUCTION_MAINTENANCE", "Pre-production maintenance"],
  ["MATERIAL_SETUP_IN_PROGRESS", "Material setup in progress"],
  ["SHIFT_HANDOVER", "Shift handover"],
  ["OTHER", "Other"],
];

const DESIGN_WAIT_REASONS = [
  ["WAITING_CLIENT_BRIEF", "Waiting for client specification / reference"],
  ["WAITING_SAMPLE_ASSETS", "Missing logo or print assets from client"],
  ["ACTIVE_DESIGN_IN_PROGRESS", "Completing another urgent design job first"],
  ["WORKLOAD_HOLD", "Temporarily held pending manager direction"],
  ["OTHER", "Other"],
];

const DESIGN_HANDOFF_CHANNELS = [
  ["TELEGRAM", "Telegram"],
  ["WHATSAPP", "WhatsApp"],
  ["FLASH_DRIVE", "USB / Flash Drive"],
  ["PHYSICAL_HANDOVER", "Physical / Counter Handover"],
];

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good Morning";
  if (hour >= 12 && hour < 17) return "Good Afternoon";
  return "Good Evening";
}

const formatDateShort = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
};

const formatDateTimeShort = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const formatHeaderDate = () =>
  new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

const formatUpdatedTime = (value) => {
  const d = value ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const alertDestination = (alert, role) => {
  const mod = String(alert?.module || "").toUpperCase();
  if (mod === "STOCK") {
    return role === "store_keeper" || role === "admin" || role === "second_manager"
      ? "/stock-alerts"
      : "/settings/notifications";
  }
  if (mod === "DESIGN") return "/workflow/design";
  if (mod === "SAMPLE") return "/workflow/sample";
  if (mod === "PRODUCTION") return "/workflow/production";
  if (mod === "FINANCE" || mod === "PAYMENT") return "/workflow/finance";
  if (mod === "DELIVERY") return "/workflow/delivery";
  return "/settings/notifications";
};

export function ManagerOperationsDashboard({ role, user, data, loading, embedded = false }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [attentionSkip, setAttentionSkip] = useState(0);
  const [attentionLimit, setAttentionLimit] = useState(7);

  const cards = data?.cards || {};
  const prod = data?.tables?.production_overview || {
    printing_orders: 0,
    garment_orders: 0,
    sample_work: 0,
  };
  const attentionItems = Array.isArray(data?.tables?.attention_items)
    ? data.tables.attention_items
    : [];
  const recentActivities = Array.isArray(data?.tables?.recent_activities)
    ? data.tables.recent_activities.slice(0, 7)
    : [];
  const lowStockPreview = Array.isArray(data?.tables?.low_stock_preview)
    ? data.tables.low_stock_preview
    : [];

  const totalProd = Math.max(
    1,
    Number(prod.printing_orders || 0) +
      Number(prod.garment_orders || 0) +
      Number(prod.sample_work || 0),
  );
  const activeStageSum =
    Number(prod.printing_orders || 0) +
    Number(prod.garment_orders || 0) +
    Number(prod.sample_work || 0);

  const pagedAttention = attentionItems.slice(
    attentionSkip,
    attentionSkip + attentionLimit,
  );

  const registeredName = user?.name || user?.email || "Manager";
  const kpis = [
    {
      label: "Active Total Jobs",
      value: cards.active_orders ?? 0,
      icon: IconClipboardList,
      tone: "neutral",
      to: "/jobs",
    },
    {
      label: "Pending Approval",
      value: cards.pending_approval ?? 0,
      icon: IconClipboardCheck,
      tone: "amber",
      to: "/workflow/design",
    },
    {
      label: "In Production Jobs",
      value: cards.in_production ?? 0,
      icon: IconBuildingFactory2,
      tone: "green",
      to: "/workflow/production",
    },
    {
      label: "Due Today Jobs",
      value: cards.due_today ?? 0,
      icon: IconCalendarEvent,
      tone: "red",
      to: "/jobs",
    },
  ];

  const productionBars = [
    {
      label: "Printing Orders",
      count: Number(prod.printing_orders || 0),
      to: "/workflow/production",
    },
    {
      label: "Garment Orders",
      count: Number(prod.garment_orders || 0),
      to: "/workflow/production",
    },
    {
      label: "Sample Orders",
      count: Number(prod.sample_work || 0),
      to: "/workflow/sample",
    },
  ];

  return (
    <div className="mgr-dashboard page-loader-host">
      {loading && <Loader />}

      {!embedded && (
        <PageHeader
          title={`${t(getTimeGreeting())}, ${t(ROLE_TITLES[role] || "Manager")}, ${registeredName}`}
          subtitle={`${t("Management overview")} · ${formatHeaderDate()}`}
          breadcrumbs={[{ label: "Home", href: "/dashboard" }, "Dashboard"]}
        />
      )}

      <section className="mgr-kpi-grid" aria-label="Key order metrics">
        {kpis.map((item) => {
          const KpiIcon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              className="mgr-kpi-card"
              onClick={() => navigate(item.to)}
            >
              <span className={`mgr-kpi-icon mgr-kpi-icon--${item.tone}`}>
                <KpiIcon size={20} stroke={1.75} />
              </span>
              <span className="mgr-kpi-copy">
                <span className="mgr-kpi-label">{t(item.label)}</span>
                <strong className="mgr-kpi-value">{item.value}</strong>
              </span>
            </button>
          );
        })}
      </section>

      <section className="mgr-panels-grid">
        <div className="mgr-column-stack">
          <article className="mgr-panel">
            <div className="mgr-panel-head">
              <div>
                <span className="mgr-eyebrow">{t("WORKSPACE")}</span>
                <h2 className="mgr-panel-title">{t("Production Overview")}</h2>
              </div>
              <span className="mgr-panel-icon" aria-hidden="true">
                <IconBuildingFactory2 size={17} stroke={1.75} />
              </span>
            </div>

            <div className="mgr-progress-list">
              {productionBars.map((bar) => {
                const pct =
                  bar.count > 0 ? Math.max(8, Math.round((bar.count / totalProd) * 100)) : 0;
                return (
                  <button
                    key={bar.label}
                    type="button"
                    className="mgr-progress-row"
                    onClick={() => navigate(bar.to)}
                  >
                    <div className="mgr-progress-meta">
                      <span className="mgr-progress-label">{t(bar.label)}</span>
                      <strong className="mgr-progress-count">{bar.count}</strong>
                    </div>
                    <div className="mgr-progress-track">
                      <div className="mgr-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mgr-status-note">
              <IconCircleCheck size={16} stroke={1.8} className="mgr-status-check" />
              <span>
                {activeStageSum === 0
                  ? "No orders are currently in these production stages."
                  : `${activeStageSum} order(s) currently active in production stages.`}
              </span>
            </div>
          </article>

          <article className="mgr-panel">
            <div className="mgr-panel-head">
              <div>
                <span className="mgr-eyebrow">LIVE FEED</span>
                <h2 className="mgr-panel-title">{t("Recent Activities")}</h2>
              </div>
              <span className="mgr-panel-icon" aria-hidden="true">
                <IconActivity size={17} stroke={1.75} />
              </span>
            </div>

            {recentActivities.length === 0 ? (
              <div className="mgr-status-note">
                <IconCircleCheck size={16} stroke={1.8} className="mgr-status-check" />
                <span>No recent workflow activities recorded yet.</span>
              </div>
            ) : (
              <div className="mgr-attention-list">
                {recentActivities.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    className="mgr-attention-item"
                    onClick={() => navigate(act.destination || "/jobs")}
                  >
                    <span className="mgr-attention-main">
                      <strong>
                        {act.job_number} · {String(act.event_type || "").replaceAll("_", " ")}
                      </strong>
                      <span>
                        {act.actor_name} · {act.customer_name}
                        {act.note ? ` · ${act.note}` : ""}
                      </span>
                    </span>
                    <span className="mgr-activity-time">{formatDateShort(act.created_at)}</span>
                  </button>
                ))}
              </div>
            )}
          </article>
        </div>

        <div className="mgr-column-stack">
          <article className="mgr-panel">
            <div className="mgr-panel-head">
              <div>
                <span className="mgr-eyebrow">{t("WORKSPACE")}</span>
                <h2 className="mgr-panel-title">{t("Orders Requiring Attention")}</h2>
              </div>
              <span className="mgr-panel-icon" aria-hidden="true">
                <IconClock size={17} stroke={1.75} />
              </span>
            </div>

            {attentionItems.length === 0 ? (
              <div className="mgr-status-note">
                <IconCircleCheck size={16} stroke={1.8} className="mgr-status-check" />
                <span>No approval or overdue items currently require attention.</span>
              </div>
            ) : (
              <>
                <div className="mgr-attention-list">
                  {pagedAttention.map((item) => (
                    <button
                      key={item.job_id}
                      type="button"
                      className="mgr-attention-item"
                      onClick={() => navigate(item.destination || "/workflow")}
                    >
                      <span className="mgr-attention-main">
                        <strong>{item.job_number}</strong>
                        <span>
                          {item.customer_name} · {item.job_type}
                        </span>
                      </span>
                      <span className="mgr-attention-badge">{item.reason}</span>
                    </button>
                  ))}
                </div>
                {attentionItems.length > 7 && (
                  <PaginationBar
                    total={attentionItems.length}
                    limit={attentionLimit}
                    skip={attentionSkip}
                    onPageChange={(nextSkip) => setAttentionSkip(nextSkip)}
                    onLimitChange={(nextSkip, nextLimit) => {
                      setAttentionSkip(nextSkip);
                      setAttentionLimit(nextLimit);
                    }}
                  />
                )}
              </>
            )}
          </article>

          <div className="mgr-subcards-grid">
            <button
              type="button"
              className="mgr-panel mgr-mini-alert-card"
              onClick={() => navigate("/stock-alerts")}
            >
              <div className="mgr-panel-head">
                <div>
                  <span className="mgr-eyebrow">{t("INVENTORY MGMT")}</span>
                  <h2 className="mgr-panel-title">{t("Low Stock")}</h2>
                </div>
                <span className="mgr-kpi-icon mgr-kpi-icon--amber">
                  <IconPackage size={18} stroke={1.75} />
                </span>
              </div>
              <strong className="mgr-mini-count">{cards.low_stock_count ?? 0} Items</strong>
              <span className="mgr-mini-meta">
                {lowStockPreview.length > 0
                  ? lowStockPreview.map((i) => i.item_name).slice(0, 2).join(", ")
                  : "All stock levels healthy"}
              </span>
            </button>

            <button
              type="button"
              className="mgr-panel mgr-mini-alert-card"
              onClick={() => navigate("/workflow/finance")}
            >
              <div className="mgr-panel-head">
                <div>
                  <span className="mgr-eyebrow">{t("FINANCE")}</span>
                  <h2 className="mgr-panel-title">{t("Overdue Unpaid Jobs")}</h2>
                </div>
                <span className="mgr-kpi-icon mgr-kpi-icon--red">
                  <IconWallet size={18} stroke={1.75} />
                </span>
              </div>
              <strong className="mgr-mini-count">{cards.overdue_unpaid_count ?? 0} Jobs</strong>
              <span className="mgr-mini-meta">
                {Number(cards.overdue_unpaid_amount || 0) > 0
                  ? `${formatETB(cards.overdue_unpaid_amount)} overdue`
                  : "No overdue balances"}
              </span>
            </button>
          </div>
        </div>
      </section>

      <footer className="mgr-footnote">
        <span>
          Live workflow counts across job intake, design review, sample desk, inventory, and finance.
        </span>
        <span>Updated: {formatUpdatedTime(data?.meta?.generated_at)}</span>
      </footer>
    </div>
  );
}

export function OperatorOperationsDashboard({ role, user, data, loading, onRefresh, embedded = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [sortDir, setSortDir] = useState("asc");
  const [skip, setSkip] = useState(0);
  const [limit, setLimit] = useState(10);
  const [nowMs] = useState(() => Date.now());
  const [actionModal, setActionModal] = useState(null);
  const [reasonCode, setReasonCode] = useState("ACTIVE_MACHINERY_OCCUPIED");
  const [reasonText, setReasonText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const triggerRefresh = () => {
    if (typeof onRefresh === "function") onRefresh();
    else dispatch(fetchDashboardReportAsync());
    window.dispatchEvent(new CustomEvent("taza:workflow-counts-refresh"));
  };

  const cards = data?.cards || {};
  const rows = useMemo(
    () =>
      Array.isArray(data?.tables?.active_production_jobs)
        ? data.tables.active_production_jobs
        : [],
    [data],
  );

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = String(a.job_number || "");
      const bv = String(b.job_number || "");
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return copy;
  }, [rows, sortDir]);

  const pagedRows = sortedRows.slice(skip, skip + limit);
  const registeredName = user?.name || user?.email || "Operator";

  const kpis = [
    {
      label: "Assigned Total Jobs",
      value: cards.assigned_total_jobs ?? 0,
      icon: IconClipboardList,
      tone: "neutral",
      to: "/workflow/production",
    },
    {
      label: "New Requested Jobs",
      value: cards.new_requested_jobs ?? 0,
      icon: IconClock,
      tone: "amber",
      to: "/workflow/production",
    },
    {
      label: "In Production Jobs",
      value: cards.in_production_jobs ?? 0,
      icon: IconBuildingFactory2,
      tone: "green",
      to: "/workflow/in-production",
    },
    {
      label: "Completed Jobs",
      value: cards.completed_jobs ?? 0,
      icon: IconCircleCheck,
      tone: "neutral",
      to: "/workflow/completed",
    },
  ];

  const isStartedJob = (job) =>
    job.stage === "IN_PRODUCTION" ||
    (job.stage === "SAMPLE" && job.sample_status === "IN_PROGRESS");

  const openModal = (job, kind) => {
    setActionModal({ job, kind });
    setReasonCode("ACTIVE_MACHINERY_OCCUPIED");
    setReasonText("");
  };

  const closeModal = () => {
    if (submitting) return;
    setActionModal(null);
    setReasonText("");
  };

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!actionModal?.job) return;
    const { job, kind } = actionModal;
    const isSample = job.stage === "SAMPLE";
    const endpoint = isSample ? `workflow/jobs/${job.job_id}/sample` : `workflow/jobs/${job.job_id}/production`;

    let payload = {};
    if (kind === "start") {
      payload = { action: "start" };
    } else if (kind === "complete") {
      payload = { action: "complete" };
    } else if (kind === "wait" || kind === "hold") {
      if (reasonText.trim().length < 3) {
        showToast("error", "Please enter a clear reason (at least 3 characters).");
        return;
      }
      if (isSample && kind === "wait") {
        payload = { action: "accept" };
      } else {
        payload = { action: "waiting", reason_code: reasonCode, reason: reasonText.trim() };
      }
    }

    setSubmitting(true);
    try {
      await axiosInstance.post(endpoint, payload);
      const label =
        kind === "start"
          ? "Production started"
          : kind === "complete"
            ? "Job marked completed"
            : kind === "hold"
              ? "Job placed on hold"
              : "Job moved to waiting";
      showToast("success", `${job.job_number}: ${label}.`);
      setActionModal(null);
      setReasonText("");
      triggerRefresh();
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        "Could not update job state.";
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mgr-dashboard page-loader-host">
      {loading && <Loader />}

      {!embedded && (
        <PageHeader
          title={`${t(getTimeGreeting())}, ${t(ROLE_TITLES[role] || "Operator")}, ${registeredName}`}
          subtitle={`${t("Floor production summary")} · ${formatHeaderDate()}`}
          breadcrumbs={[{ label: "Home", href: "/dashboard" }, "Dashboard"]}
        />
      )}

      <section className="mgr-kpi-grid" aria-label="Operator job metrics">
        {kpis.map((item) => {
          const KpiIcon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              className="mgr-kpi-card"
              onClick={() => navigate(item.to)}
            >
              <span className={`mgr-kpi-icon mgr-kpi-icon--${item.tone}`}>
                <KpiIcon size={20} stroke={1.75} />
              </span>
              <span className="mgr-kpi-copy">
                <span className="mgr-kpi-label">{t(item.label)}</span>
                <strong className="mgr-kpi-value">{item.value}</strong>
              </span>
            </button>
          );
        })}
      </section>

      <section className="mgr-panel">
        <div className="mgr-panel-head">
          <div>
            <span className="mgr-eyebrow">{t("PRODUCTIONS")}</span>
            <h2 className="mgr-panel-title">{t("Active Production Jobs")}</h2>
          </div>
          <span className="mgr-attention-badge">{sortedRows.length}</span>
        </div>

        {sortedRows.length === 0 ? (
          <div className="mgr-status-note">
            <IconCircleCheck size={16} stroke={1.8} className="mgr-status-check" />
            <span>No active production jobs are assigned to your floor right now.</span>
          </div>
        ) : (
          <>
            <div className="op-table-scroll">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>
                      <button
                        type="button"
                        className="op-sort-btn"
                        onClick={() => setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))}
                        title="Sort by Job ID"
                      >
                        <span>{t("Job ID")}</span>
                        {sortDir === "asc" ? (
                          <IconArrowUp size={13} />
                        ) : sortDir === "desc" ? (
                          <IconArrowDown size={13} />
                        ) : (
                          <IconArrowsSort size={13} />
                        )}
                      </button>
                    </th>
                    <th>{t("Job Description / Type")}</th>
                    <th className="text-right">{t("Quantity")}</th>
                    <th>{t("Unit")}</th>
                    <th>{t("Status")}</th>
                    <th>{t("Priority")}</th>
                    <th>{t("Due Date & Time")}</th>
                    <th className="text-right">{t("Action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((job) => {
                    const started = isStartedJob(job);
                    const dueMs = job.due_date ? new Date(job.due_date).getTime() : null;
                    const overdue = dueMs !== null && dueMs < nowMs;
                    return (
                      <tr key={job.job_id}>
                        <td>
                          <strong>{job.job_number}</strong>
                        </td>
                        <td>
                          <div className="op-desc-cell">
                            <strong>{job.job_type || "—"}</strong>
                            {job.job_description && <small>{job.job_description}</small>}
                          </div>
                        </td>
                        <td className="text-right">{job.quantity ?? "—"}</td>
                        <td>{job.unit || "pcs"}</td>
                        <td>
                          <span className={`status-pill ${statusToClass(job.stage)}`}>
                            {String(job.stage || "").replaceAll("_", " ")}
                          </span>
                        </td>
                        <td>
                          <span className="status-pill">
                            {String(job.urgency_level || "normal").toUpperCase()}
                          </span>
                        </td>
                        <td className={overdue ? "cell-overdue" : "cell-muted"}>
                          {formatDateTimeShort(job.due_date)}
                        </td>
                        <td className="text-right">
                          <div className="op-row-actions">
                            {!started ? (
                              <>
                                <Tooltip content="Mark job waiting with a clear reason" position="top">
                                  <button
                                    type="button"
                                    className="op-action-btn"
                                    onClick={() => openModal(job, "wait")}
                                  >
                                    {t("Wait")}
                                  </button>
                                </Tooltip>
                                <Tooltip content="Confirm to start production now" position="top">
                                  <button
                                    type="button"
                                    className="op-action-btn op-action-btn--primary"
                                    onClick={() => openModal(job, "start")}
                                  >
                                    {t("Start")}
                                  </button>
                                </Tooltip>
                              </>
                            ) : (
                              <>
                                <Tooltip content="Put active production on hold with reason" position="top">
                                  <button
                                    type="button"
                                    className="op-action-btn"
                                    onClick={() => openModal(job, "hold")}
                                  >
                                    {t("Hold")}
                                  </button>
                                </Tooltip>
                                <Tooltip content="Confirm job production completion" position="top">
                                  <button
                                    type="button"
                                    className="op-action-btn op-action-btn--primary"
                                    onClick={() => openModal(job, "complete")}
                                  >
                                    {t("Complete")}
                                  </button>
                                </Tooltip>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <PaginationBar
              total={sortedRows.length}
              limit={limit}
              skip={skip}
              onPageChange={(nextSkip) => setSkip(nextSkip)}
              onLimitChange={(nextSkip, nextLimit) => {
                setSkip(nextSkip);
                setLimit(nextLimit);
              }}
            />
          </>
        )}
      </section>

      {actionModal && (
        <div
          className="op-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <form className="op-modal-card" onSubmit={handleConfirmAction}>
            <div className="op-modal-head">
              <div>
                <span className="mgr-eyebrow">{actionModal.job.job_number}</span>
                <h3>
                  {actionModal.kind === "start"
                    ? "Confirm Start Production"
                    : actionModal.kind === "complete"
                      ? "Confirm Complete Job"
                      : actionModal.kind === "hold"
                        ? "Put Job on Hold (Reason Required)"
                        : "Mark Job Waiting (Reason Required)"}
                </h3>
              </div>
              <button
                type="button"
                className="op-modal-close"
                onClick={closeModal}
                aria-label="Close modal"
              >
                <IconX size={18} />
              </button>
            </div>

            <div className="op-modal-body">
              {actionModal.kind === "start" && (
                <p>
                  Confirm starting work on <strong>{actionModal.job.job_number}</strong> (
                  {actionModal.job.job_type}, {actionModal.job.quantity}{" "}
                  {actionModal.job.unit || "pcs"}).
                </p>
              )}
              {actionModal.kind === "complete" && (
                <p>
                  Confirm that production is finished for{" "}
                  <strong>{actionModal.job.job_number}</strong>. This hands the job over to Finance.
                </p>
              )}
              {(actionModal.kind === "wait" || actionModal.kind === "hold") && (
                <>
                  <label className="op-modal-field">
                    <span>Reason Category *</span>
                    <select
                      value={reasonCode}
                      onChange={(e) => setReasonCode(e.target.value)}
                    >
                      {WAITING_REASONS.map(([code, label]) => (
                        <option key={code} value={code}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="op-modal-field">
                    <span>Explanation *</span>
                    <textarea
                      rows={3}
                      required
                      minLength={3}
                      value={reasonText}
                      onChange={(e) => setReasonText(e.target.value)}
                      placeholder="Enter clear reason for holding or waiting..."
                    />
                  </label>
                </>
              )}
            </div>

            <div className="op-modal-footer">
              <button
                type="button"
                className="op-action-btn"
                onClick={closeModal}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="op-action-btn op-action-btn--primary"
                disabled={submitting}
              >
                {submitting
                  ? "Saving…"
                  : actionModal.kind === "start"
                    ? "Yes, Start Job"
                    : actionModal.kind === "complete"
                      ? "Yes, Mark Completed"
                      : actionModal.kind === "hold"
                        ? "Confirm Hold"
                        : "Confirm Wait"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function DesignerOperationsDashboard({ user, data, loading, onRefresh, embedded = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [sortDir, setSortDir] = useState("asc");
  const [skip, setSkip] = useState(0);
  const [limit, setLimit] = useState(10);
  const [nowMs] = useState(() => Date.now());
  const [actionModal, setActionModal] = useState(null);
  const [reasonCode, setReasonCode] = useState("WAITING_CLIENT_BRIEF");
  const [reasonText, setReasonText] = useState("");
  const [channel, setChannel] = useState("TELEGRAM");
  const [reference, setReference] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const cards = data?.cards || {};
  const rows = useMemo(
    () => (Array.isArray(data?.tables?.active_design_jobs) ? data.tables.active_design_jobs : []),
    [data],
  );

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = String(a?.job_number || "");
      const bv = String(b?.job_number || "");
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return copy;
  }, [rows, sortDir]);

  const pagedRows = useMemo(() => sortedRows.slice(skip, skip + limit), [sortedRows, skip, limit]);
  const registeredName = user?.name || user?.full_name || user?.email || "Designer";

  const triggerRefresh = () => {
    if (typeof onRefresh === "function") onRefresh();
    else dispatch(fetchDashboardReportAsync());
    window.dispatchEvent(new CustomEvent("taza:workflow-counts-refresh"));
  };

  const kpis = [
    {
      label: "Assigned Jobs",
      value: cards.assigned_design_tasks ?? 0,
      hint: "Visible in design workflow",
      icon: IconPalette,
      tone: "dark",
      to: "/workflow/design",
    },
    {
      label: "New Requested Jobs",
      value: cards.new_requested_design ?? 0,
      hint: "Awaiting design start or waiting",
      icon: IconClock,
      tone: "amber",
      to: "/workflow/design",
    },
    {
      label: "In Design Jobs",
      value: cards.in_design_tasks ?? 0,
      hint: "Currently being designed",
      icon: IconBuildingFactory2,
      tone: "dark",
      to: "/workflow/design",
    },
    {
      label: "Completed Jobs",
      value: cards.completed_design_tasks ?? 0,
      hint: "Sent or approved designs",
      icon: IconCircleCheck,
      tone: "green",
      to: "/workflow/completed",
    },
  ];

  const openModal = (job, kind) => {
    setActionModal({ job, kind });
    setReasonCode("WAITING_CLIENT_BRIEF");
    setReasonText("");
    setChannel("TELEGRAM");
    setReference("");
  };

  const closeModal = () => {
    if (submitting) return;
    setActionModal(null);
    setReasonText("");
    setReference("");
  };

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!actionModal?.job) return;
    const { job, kind } = actionModal;
    let payload = {};
    if (kind === "start") {
      payload = { action: "accept" };
    } else if (kind === "waiting" || kind === "hold") {
      if (reasonText.trim().length < 3) {
        showToast("error", "Please enter a clear reason (at least 3 characters).");
        return;
      }
      const preset = DESIGN_WAIT_REASONS.find(([c]) => c === reasonCode)?.[1] || reasonCode;
      payload = { action: "waiting", reason_code: reasonCode, reason: `${preset}: ${reasonText.trim()}` };
    } else if (kind === "complete") {
      payload = {
        action: "sent",
        channel,
        reference: reference.trim() || undefined,
        note: reasonText.trim() || undefined,
      };
    }

    setSubmitting(true);
    try {
      await axiosInstance.post(`workflow/jobs/${job.job_id}/design`, payload);
      const label =
        kind === "start"
          ? "Design started"
          : kind === "complete"
            ? "Design completed & sent"
            : kind === "hold"
              ? "Design put on hold"
              : "Marked waiting";
      showToast("success", `${job.job_number}: ${label}.`);
      setActionModal(null);
      setReasonText("");
      setReference("");
      triggerRefresh();
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        "Could not update design status.";
      showToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mgr-dashboard page-loader-host">
      {loading && <Loader />}

      {!embedded && (
        <PageHeader
          title={`${t(getTimeGreeting())}, ${t("Designer")}, ${registeredName}`}
          subtitle={`${t("Active artwork queue")} · ${formatHeaderDate()}`}
          breadcrumbs={[{ label: "Home", href: "/dashboard" }, "Dashboard"]}
        />
      )}

      <section className="mgr-kpi-grid" aria-label="Designer job metrics">
        {kpis.map((item) => {
          const KpiIcon = item.icon;
          return (
            <Tooltip key={item.label} content={t(item.label)} position="top">
              <button
                type="button"
                className="mgr-kpi-card"
                onClick={() => navigate(item.to)}
              >
                <span className={`mgr-kpi-icon mgr-kpi-icon--${item.tone}`}>
                  <KpiIcon size={20} stroke={1.75} />
                </span>
                <span className="mgr-kpi-copy">
                  <span className="mgr-kpi-label">{t(item.label)}</span>
                  <strong className="mgr-kpi-value">{item.value}</strong>
                  <span className="mgr-kpi-hint">{item.hint}</span>
                </span>
              </button>
            </Tooltip>
          );
        })}
      </section>

      <section className="mgr-panel">
        <div className="mgr-panel-head">
          <div>
            <h2 className="mgr-panel-title">{t("Active Designing Jobs")}</h2>
            <p className="mgr-subtitle">
              Track artwork requests, wait/hold with clear reasons, and confirm completion to notify managers.
            </p>
          </div>
          <span className="mgr-panel-count">{sortedRows.length}</span>
        </div>

        {sortedRows.length === 0 ? (
          <p className="mgr-empty">No active designing jobs right now.</p>
        ) : (
          <>
            <div className="op-table-scroll">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>
                      <Tooltip content="Sort by Job ID" position="top">
                        <button
                          type="button"
                          className="op-sort-btn"
                          onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                        >
                          <span>{t("Job ID / No")}</span>
                          {sortDir === "asc" ? (
                            <IconArrowUp size={14} />
                          ) : sortDir === "desc" ? (
                            <IconArrowDown size={14} />
                          ) : (
                            <IconArrowsSort size={14} />
                          )}
                        </button>
                      </Tooltip>
                    </th>
                    <th>{t("Job Description")}</th>
                    <th>{t("Dimensions / Quantity")}</th>
                    <th>{t("Unit")}</th>
                    <th>{t("Priority")}</th>
                    <th>{t("Status")}</th>
                    <th>{t("Due Date & Time")}</th>
                    <th className="text-right">{t("Action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((job) => {
                    const dStatus = String(job.design_status || "PENDING").toUpperCase();
                    const isStarted = dStatus === "IN_PROGRESS";
                    const isWaiting = dStatus === "WAITING";
                    const dueMs = job.due_date ? new Date(job.due_date).getTime() : null;
                    const overdue = dueMs !== null && dueMs < nowMs;
                    return (
                      <tr key={job.job_id}>
                        <td>
                          <strong>{job.job_number}</strong>
                        </td>
                        <td>
                          <div className="op-desc-cell">
                            <strong>{job.job_type || "—"}</strong>
                            {job.job_description && <small>{job.job_description}</small>}
                          </div>
                        </td>
                        <td>
                          {job.size ? `${job.size} · ` : ""}
                          <strong>{job.quantity ?? "—"}</strong>
                        </td>
                        <td>{job.unit || "PCS"}</td>
                        <td>
                          <span className="status-pill">
                            {String(job.urgency_level || job.job_priority || "normal").toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <span className={`status-pill ${statusToClass(dStatus === "REJECTED" ? "rejected" : dStatus)}`}>
                            {dStatus.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className={overdue ? "cell-overdue" : "cell-muted"}>
                          {formatDateTimeShort(job.due_date)}
                        </td>
                        <td className="text-right">
                          <div className="op-row-actions">
                            {!isStarted ? (
                              <>
                                <Tooltip
                                  content={isWaiting ? "Already in waiting queue" : "Put design in waiting with clear reason"}
                                  position="top"
                                >
                                  <button
                                    type="button"
                                    className="op-action-btn"
                                    disabled={isWaiting}
                                    onClick={() => openModal(job, "waiting")}
                                  >
                                    {t("Waiting")}
                                  </button>
                                </Tooltip>
                                <Tooltip content="Confirm to start designing this job" position="top">
                                  <button
                                    type="button"
                                    className="op-action-btn op-action-btn--primary"
                                    onClick={() => openModal(job, "start")}
                                  >
                                    {t("Start Design")}
                                  </button>
                                </Tooltip>
                              </>
                            ) : (
                              <>
                                <Tooltip content="Hold active design with reason" position="top">
                                  <button
                                    type="button"
                                    className="op-action-btn"
                                    onClick={() => openModal(job, "hold")}
                                  >
                                    {t("Hold")}
                                  </button>
                                </Tooltip>
                                <Tooltip content="Confirm design finished & log send channel" position="top">
                                  <button
                                    type="button"
                                    className="op-action-btn op-action-btn--primary"
                                    onClick={() => openModal(job, "complete")}
                                  >
                                    {t("Complete")}
                                  </button>
                                </Tooltip>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <PaginationBar
              total={sortedRows.length}
              limit={limit}
              skip={skip}
              onPageChange={(nextSkip) => setSkip(nextSkip)}
              onLimitChange={(nextSkip, nextLimit) => {
                setSkip(nextSkip);
                setLimit(nextLimit);
              }}
            />
          </>
        )}
      </section>

      {actionModal && (
        <div
          className="op-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <form className="op-modal-card" onSubmit={handleConfirmAction}>
            <div className="op-modal-head">
              <div>
                <span className="mgr-eyebrow">{actionModal.job.job_number}</span>
                <h3>
                  {actionModal.kind === "start"
                    ? "Confirm Start Design"
                    : actionModal.kind === "complete"
                      ? "Confirm Complete & Send Design"
                      : actionModal.kind === "hold"
                        ? "Put Design on Hold (Reason Required)"
                        : "Mark Design Waiting (Reason Required)"}
                </h3>
              </div>
              <button type="button" className="op-modal-close" onClick={closeModal} aria-label="Close modal">
                <IconX size={18} />
              </button>
            </div>

            <div className="op-modal-body">
              {actionModal.kind === "start" && (
                <p>
                  Confirm starting artwork design for <strong>{actionModal.job.job_number}</strong> (
                  {actionModal.job.job_type}, qty {actionModal.job.quantity} {actionModal.job.unit || "PCS"}).
                </p>
              )}

              {(actionModal.kind === "waiting" || actionModal.kind === "hold") && (
                <>
                  <label className="op-modal-field">
                    <span>Reason Category *</span>
                    <select value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}>
                      {DESIGN_WAIT_REASONS.map(([code, label]) => (
                        <option key={code} value={code}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="op-modal-field">
                    <span>Clear Reason *</span>
                    <textarea
                      rows={3}
                      required
                      minLength={3}
                      value={reasonText}
                      onChange={(e) => setReasonText(e.target.value)}
                      placeholder="Explain why this design is waiting or held..."
                    />
                  </label>
                </>
              )}

              {actionModal.kind === "complete" && (
                <>
                  <p>
                    Confirm that the design for <strong>{actionModal.job.job_number}</strong> is completed and ready for manager review.
                  </p>
                  <label className="op-modal-field">
                    <span>Sent / Shared Via *</span>
                    <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                      {DESIGN_HANDOFF_CHANNELS.map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="op-modal-field">
                    <span>File Reference / Link (optional)</span>
                    <input
                      type="text"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="e.g. proof-v1.pdf or Telegram message ref"
                      style={{ height: 36, padding: "0 10px", borderRadius: 8, border: "1px solid #d4d4d8" }}
                    />
                  </label>
                  <label className="op-modal-field">
                    <span>Handoff Note (optional)</span>
                    <textarea
                      rows={2}
                      value={reasonText}
                      onChange={(e) => setReasonText(e.target.value)}
                      placeholder="Notes for manager..."
                    />
                  </label>
                </>
              )}
            </div>

            <div className="op-modal-footer">
              <button type="button" className="op-action-btn" onClick={closeModal} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" className="op-action-btn op-action-btn--primary" disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : actionModal.kind === "start"
                    ? "Yes, Start Design"
                    : actionModal.kind === "complete"
                      ? "Yes, Complete & Notify"
                      : actionModal.kind === "hold"
                        ? "Confirm Hold"
                        : "Confirm Waiting"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function FinanceOperationsDashboard({ user, data, loading, onRefresh, embedded = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [sortDir, setSortDir] = useState("asc");
  const [skip, setSkip] = useState(0);
  const [limit, setLimit] = useState(10);
  const [deliverModal, setDeliverModal] = useState(null);
  const [recipientName, setRecipientName] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [invoiceBusyId, setInvoiceBusyId] = useState("");

  const cards = data?.cards || {};
  const rows = useMemo(
    () => (Array.isArray(data?.tables?.finance_action_jobs) ? data.tables.finance_action_jobs : []),
    [data],
  );

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = String(a?.job_number || "");
      const bv = String(b?.job_number || "");
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return copy;
  }, [rows, sortDir]);

  const pagedRows = useMemo(() => sortedRows.slice(skip, skip + limit), [sortedRows, skip, limit]);
  const registeredName = user?.name || user?.full_name || user?.email || "Finance Officer";

  const triggerRefresh = () => {
    if (typeof onRefresh === "function") onRefresh();
    else dispatch(fetchDashboardReportAsync());
    window.dispatchEvent(new CustomEvent("taza:workflow-counts-refresh"));
  };

  const matrixCards = [
    {
      key: "today",
      title: "Today Income",
      tooltip: "Payments collected today broken down by Garment/Printing and VAT/NVat",
      values: cards.today_income_breakdown || { total: 0, garment: 0, printing: 0, vat: 0, nvat: 0 },
      icon: IconWallet,
      overdue: false,
    },
    {
      key: "month",
      title: "One Month Income",
      tooltip: "Current calendar month collected revenue",
      values: cards.month_income_breakdown || { total: 0, garment: 0, printing: 0, vat: 0, nvat: 0 },
      icon: IconCalendarEvent,
      overdue: false,
    },
    {
      key: "prev_month",
      title: "Previous Month",
      tooltip: "Prior calendar month collected revenue",
      values: cards.previous_month_income_breakdown || { total: 0, garment: 0, printing: 0, vat: 0, nvat: 0 },
      icon: IconClipboardCheck,
      overdue: false,
    },
    {
      key: "overdue_unpaid",
      title: "Overdue / Unpaid Income",
      tooltip: "Outstanding receivables across unpaid and partial job orders",
      values: cards.overdue_unpaid_breakdown || { total: 0, garment: 0, printing: 0, vat: 0, nvat: 0 },
      icon: IconAlertTriangle,
      overdue: true,
    },
  ];

  const handleOpenDeliver = (job) => {
    setDeliverModal(job);
    setRecipientName(job.customer_name || "");
    setDeliveryNote("");
  };

  const handleConfirmDeliver = async (e) => {
    e.preventDefault();
    if (!deliverModal) return;
    if (recipientName.trim().length < 2) {
      showToast("error", "Enter the recipient name to confirm customer handover.");
      return;
    }
    setSubmitting(true);
    try {
      await axiosInstance.post(`workflow/jobs/${deliverModal.job_id}/finance`, {
        action: "deliver",
        recipient_name: recipientName.trim(),
        notes: deliveryNote.trim() || undefined,
        confirm_clearance: true,
      });
      showToast("success", `${deliverModal.job_number} marked as delivered.`);
      setDeliverModal(null);
      setRecipientName("");
      setDeliveryNote("");
      triggerRefresh();
    } catch (err) {
      showToast("error", err?.response?.data?.detail || err?.response?.data?.message || "Could not confirm delivery.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendInvoice = async (job) => {
    setInvoiceBusyId(job.job_id);
    try {
      const { data: resData } = await axiosInstance.post(`workflow/jobs/${job.job_id}/ensure-invoice`, {
        document_type: "invoice",
      });
      const pricingId = resData?.pricing_id || resData?.id || job.pricing_id;
      showToast(
        "success",
        `Invoice ${resData?.price_record_number || ""} generated for ${job.customer_name || job.job_number}.`,
      );
      triggerRefresh();
      if (pricingId) {
        navigate(`/finance/documents/${pricingId}?type=invoice`);
      }
    } catch (err) {
      showToast("error", err?.response?.data?.detail || err?.response?.data?.message || "Could not generate invoice.");
    } finally {
      setInvoiceBusyId("");
    }
  };

  return (
    <div className="mgr-dashboard page-loader-host">
      {loading && <Loader />}

      {!embedded && (
        <PageHeader
          title={`${t(getTimeGreeting())}, ${t("Finance")}, ${registeredName}`}
          subtitle={`${t("Revenue breakdown & action-required settlements")} · ${formatHeaderDate()}`}
          breadcrumbs={[{ label: "Home", href: "/dashboard" }, "Dashboard"]}
        />
      )}

      <section className="fin-kpi-grid" aria-label="Finance income breakdown">
        {matrixCards.map((card) => {
          const CardIcon = card.icon;
          const v = card.values || {};
          return (
            <Tooltip key={card.key} content={card.tooltip} position="top">
              <div className={`fin-matrix-card${card.overdue ? " fin-matrix-card--overdue" : ""}`}>
                <div className="fin-matrix-head">
                  <div>
                    <span className="fin-matrix-label">{t(card.title)}</span>
                    <strong className="fin-matrix-total">{formatETB(v.total || 0)}</strong>
                  </div>
                  <span className={`mgr-kpi-icon ${card.overdue ? "mgr-kpi-icon--red" : "mgr-kpi-icon--dark"}`}>
                    <CardIcon size={18} stroke={1.75} />
                  </span>
                </div>

                <div className="fin-matrix-split">
                  <div className="fin-matrix-cell">
                    <span>{t("Garment")}</span>
                    <strong>{formatETB(v.garment || 0)}</strong>
                  </div>
                  <div className="fin-matrix-cell">
                    <span>{t("Printing")}</span>
                    <strong>{formatETB(v.printing || 0)}</strong>
                  </div>
                </div>

                <div className="fin-matrix-split fin-matrix-split--secondary">
                  <div className="fin-matrix-cell">
                    <span>{t("VAT")}</span>
                    <strong>{formatETB(v.vat || 0)}</strong>
                  </div>
                  <div className="fin-matrix-cell">
                    <span>{t("NVat")}</span>
                    <strong>{formatETB(v.nvat || 0)}</strong>
                  </div>
                </div>
              </div>
            </Tooltip>
          );
        })}
      </section>

      <section className="mgr-panel">
        <div className="mgr-panel-head">
          <div>
            <h2 className="mgr-panel-title">{t("Action Required Jobs")}</h2>
            <p className="mgr-subtitle">
              Confirm customer delivery clearance or generate and send client invoices for unpaid/partial jobs.
            </p>
          </div>
          <span className="mgr-panel-count">{sortedRows.length}</span>
        </div>

        {sortedRows.length === 0 ? (
          <p className="mgr-empty">No action-required finance jobs right now.</p>
        ) : (
          <>
            <div className="op-table-scroll">
              <table className="op-table">
                <thead>
                  <tr>
                    <th>
                      <Tooltip content="Sort by Job ID / No" position="top">
                        <button
                          type="button"
                          className="op-sort-btn"
                          onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                        >
                          <span>{t("Job ID / No")}</span>
                          {sortDir === "asc" ? (
                            <IconArrowUp size={14} />
                          ) : sortDir === "desc" ? (
                            <IconArrowDown size={14} />
                          ) : (
                            <IconArrowsSort size={14} />
                          )}
                        </button>
                      </Tooltip>
                    </th>
                    <th>{t("Job Description / Type")}</th>
                    <th>{t("Customer")}</th>
                    <th className="text-right">{t("Quantity")}</th>
                    <th>{t("Unit")}</th>
                    <th>{t("Payment Status")}</th>
                    <th className="text-right">{t("Paid")}</th>
                    <th className="text-right">{t("Remaining")}</th>
                    <th>{t("Due Date")}</th>
                    <th>{t("Status")}</th>
                    <th className="text-right">{t("Action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((job) => {
                    const payStatus = String(job.payment_status || "UNPAID").toUpperCase();
                    const canSendInvoice = payStatus !== "PAID";
                    const canDeliver = !job.payment_hold && job.stage !== "DELIVERED";
                    return (
                      <tr key={job.job_id}>
                        <td>
                          <strong>{job.job_number}</strong>
                        </td>
                        <td>
                          <div className="op-desc-cell">
                            <strong>{job.job_type || "—"}</strong>
                            {job.job_description && <small>{job.job_description}</small>}
                          </div>
                        </td>
                        <td>{job.customer_name || "—"}</td>
                        <td className="text-right">{job.quantity ?? "—"}</td>
                        <td>{job.unit || "PCS"}</td>
                        <td>
                          <span className={`status-pill ${statusToClass(job.payment_hold ? "hold" : payStatus)}`}>
                            {job.payment_hold ? "PAYMENT HOLD" : payStatus}
                          </span>
                        </td>
                        <td className="text-right">{formatETB(job.paid_amount || 0)}</td>
                        <td className="text-right">
                          <strong>{formatETB(job.remaining_amount || 0)}</strong>
                        </td>
                        <td className="cell-muted">{formatDateShort(job.due_date)}</td>
                        <td>
                          <span className={`status-pill ${statusToClass(job.stage)}`}>
                            {String(job.stage || "").replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="text-right">
                          <div className="op-row-actions">
                            <Tooltip
                              content={
                                job.payment_hold
                                  ? `Blocked by payment hold: ${job.payment_hold_reason || "Release hold first"}`
                                  : job.stage === "DELIVERED"
                                    ? "Already delivered"
                                    : "Confirm handover and deliver this job"
                              }
                              position="top"
                            >
                              <button
                                type="button"
                                className="op-action-btn"
                                disabled={!canDeliver}
                                onClick={() => handleOpenDeliver(job)}
                              >
                                <IconTruck size={14} />
                                <span>{t("Deliver")}</span>
                              </button>
                            </Tooltip>
                            {canSendInvoice && (
                              <Tooltip
                                content="Generate invoice and open document to send to client"
                                position="top"
                              >
                                <button
                                  type="button"
                                  className="op-action-btn op-action-btn--primary"
                                  disabled={invoiceBusyId === job.job_id}
                                  onClick={() => handleSendInvoice(job)}
                                >
                                  <IconFileInvoice size={14} />
                                  <span>{invoiceBusyId === job.job_id ? "Preparing..." : t("Send Invoice")}</span>
                                </button>
                              </Tooltip>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <PaginationBar
              total={sortedRows.length}
              limit={limit}
              skip={skip}
              onPageChange={(nextSkip) => setSkip(nextSkip)}
              onLimitChange={(nextSkip, nextLimit) => {
                setSkip(nextSkip);
                setLimit(nextLimit);
              }}
            />
          </>
        )}
      </section>

      {deliverModal && (
        <div
          className="op-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !submitting) setDeliverModal(null);
          }}
        >
          <form className="op-modal-card" onSubmit={handleConfirmDeliver}>
            <div className="op-modal-head">
              <div>
                <span className="mgr-eyebrow">{deliverModal.job_number}</span>
                <h3>Confirm Job Delivery</h3>
              </div>
              <button
                type="button"
                className="op-modal-close"
                onClick={() => !submitting && setDeliverModal(null)}
                aria-label="Close modal"
              >
                <IconX size={18} />
              </button>
            </div>
            <div className="op-modal-body">
              <p>
                Confirm handover of <strong>{deliverModal.job_number}</strong> for{" "}
                <strong>{deliverModal.customer_name || "Customer"}</strong> (Payment:{" "}
                <strong>{deliverModal.payment_status || "UNPAID"}</strong> · Remaining:{" "}
                <strong>{formatETB(deliverModal.remaining_amount || 0)}</strong>).
              </p>
              <label className="op-modal-field">
                <span>Recipient Full Name *</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Enter person receiving the delivered goods..."
                  style={{ height: 36, padding: "0 10px", borderRadius: 8, border: "1px solid #d4d4d8" }}
                />
              </label>
              <label className="op-modal-field">
                <span>Delivery / Clearance Note (optional)</span>
                <textarea
                  rows={2}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="Optional receipt or credit authorization reference..."
                />
              </label>
            </div>
            <div className="op-modal-footer">
              <button
                type="button"
                className="op-action-btn"
                onClick={() => setDeliverModal(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button type="submit" className="op-action-btn op-action-btn--primary" disabled={submitting}>
                {submitting ? "Confirming..." : "Yes, Confirm Delivery"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const data = useSelector(selectDashboardReportData);
  const loading = useSelector(selectDashboardReportLoading);
  const error = useSelector(selectDashboardReportError);
  const pagePreloading = useInitialPageLoader();
  const { user } = useAuth();

  const role = String(data?.meta?.role || user?.role || "").toLowerCase();
  const shortcuts = ROLE_SHORTCUTS[role] || [
    { label: "Work Centre", to: "/workflow", icon: IconLayoutKanban, primary: true },
  ];
  const subtitle = ROLE_SUBTITLES[role] || "Role-filtered work summary and priority alerts.";

  if (!data && (loading || pagePreloading)) {
    return (
      <div className="dashboard page-loader-host">
        <Loader />
      </div>
    );
  }

  if (!data && error) {
    return (
      <div className="dashboard">
        <PageHeader
          title="Dashboard"
          subtitle={subtitle}
          breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }]}
        />
        <div className="dashboard-error-banner">
          <span>{error}</span>
          <button
            type="button"
            className="alert-open-btn"
            onClick={() => dispatch(fetchDashboardReportAsync())}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  if (MANAGER_ROLES.has(role)) {
    return <ManagerOperationsDashboard role={role} user={user} data={data} loading={loading} />;
  }

  if (OPERATOR_ROLES.has(role)) {
    return <OperatorOperationsDashboard role={role} user={user} data={data} loading={loading} />;
  }

  if (role === "designer") {
    return <DesignerOperationsDashboard user={user} data={data} loading={loading} />;
  }

  if (role === "finance") {
    return <FinanceOperationsDashboard user={user} data={data} loading={loading} />;
  }

  const { cards = {}, tables: table = {} } = data;
  const isDesigner = role === "designer";
  const isStorekeeper = role === "store_keeper" || role === "storekeeper";
  const isFinance = role === "finance";

  const lowStockColumns = [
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
    {
      key: "movement_date",
      label: "Date",
      render: (row) => formatDateTimeShort(row.movement_date),
    },
  ];

  const designTaskColumns = [
    { key: "job_number", label: "Job No." },
    { key: "customer_name", label: "Customer" },
    { key: "job_type", label: "Work" },
    {
      key: "stage",
      label: "Stage",
      render: (row) => (
        <span
          className={`status-pill ${statusToClass(
            row.design_status === "REJECTED" ? "rejected" : row.stage,
          )}`}
        >
          {row.design_status === "REJECTED"
            ? "REVISION"
            : String(row.stage || "").replaceAll("_", " ")}
        </span>
      ),
    },
    {
      key: "due_date",
      label: "Due",
      render: (row) => formatDateShort(row.due_date),
    },
  ];

  const financeTaskColumns = [
    { key: "job_number", label: "Job No." },
    { key: "customer_name", label: "Customer" },
    {
      key: "stage",
      label: "Stage",
      render: (row) => (
        <span className={`status-pill ${statusToClass(row.stage)}`}>
          {String(row.stage || "").replaceAll("_", " ")}
        </span>
      ),
    },
    {
      key: "payment_status",
      label: "Payment",
      render: (row) => (row.payment_hold ? "HOLD" : row.payment_status || "PENDING"),
    },
    {
      key: "due_date",
      label: "Due",
      render: (row) => formatDateShort(row.due_date),
    },
  ];

  const alertColumns = [
    { key: "title", label: "Alert" },
    {
      key: "module",
      label: "Area",
      render: (row) => String(row.module || "SYSTEM").replaceAll("_", " "),
    },
    {
      key: "created_at",
      label: "Time",
      render: (row) => formatDateTimeShort(row.created_at),
    },
    {
      key: "action",
      label: "Action",
      align: "right",
      render: (row) => (
        <button
          type="button"
          className="alert-open-btn"
          onClick={() => navigate(alertDestination(row, role))}
        >
          Open
        </button>
      ),
    },
  ];

  return (
    <div className="dashboard page-loader-host">
      {loading && <Loader />}
      <PageHeader
        title="Dashboard"
        subtitle={subtitle}
        breadcrumbs={[{ label: "Home", href: "/dashboard" }, "Dashboard"]}
      />

      <div className="dashboard-shortcuts" role="navigation" aria-label="Quick shortcuts">
        {shortcuts.map((shortcut) => {
          const ShortcutIcon = shortcut.icon;
          return (
            <button
              key={shortcut.to}
              type="button"
              className={`dashboard-shortcut-btn${
                shortcut.primary ? " dashboard-shortcut-btn--primary" : ""
              }`}
              onClick={() => navigate(shortcut.to)}
            >
              {ShortcutIcon && <ShortcutIcon size={16} stroke={1.8} />}
              <span>{shortcut.label}</span>
            </button>
          );
        })}
      </div>

      <StatsGrid cards={cards} role={role} />

      <div className="tables-grid">
        {isDesigner && (
          <DataTable
            title="Design Queue"
            items={table?.task_queue ?? []}
            columns={designTaskColumns}
            rowKey="job_id"
            emptyMessage="No design tasks assigned right now."
            viewAll="/workflow/design"
          />
        )}

        {isFinance && (
          <DataTable
            title="Finance Inbox"
            items={table?.task_queue ?? []}
            columns={financeTaskColumns}
            rowKey="job_id"
            emptyMessage="No jobs awaiting finance reconciliation."
            viewAll="/workflow/finance"
          />
        )}

        {isStorekeeper && (
          <>
            <DataTable
              title="Low Stock Alerts"
              items={table?.low_stock_alerts ?? []}
              columns={lowStockColumns}
              rowKey="item_code"
              emptyMessage="All stock levels are healthy."
              viewAll="/stock-alerts"
            />
            <DataTable
              title="Recent Stock Movements"
              items={table?.recent_movements ?? []}
              columns={movementColumns}
              rowKey={(row, idx) => `${row.item_code}-${row.movement_date}-${idx}`}
              emptyMessage="No recent stock movements."
              viewAll="/inventory"
            />
          </>
        )}

        {!isDesigner && !isStorekeeper && !isFinance && (
          <RecentJobsTable
            jobs={table?.recent_jobs ?? []}
            title="Floor Work Queue"
            viewAll="/workflow"
          />
        )}

        <DataTable
          title="Priority Alerts"
          items={table?.priority_alerts ?? []}
          columns={alertColumns}
          rowKey="id"
          emptyMessage="No unread priority alerts."
          viewAll="/settings/notifications"
        />
      </div>
    </div>
  );
}
