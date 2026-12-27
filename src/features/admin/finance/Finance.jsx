import ReportExportToolbar from "./ReportExportToolbar";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  IconArrowDownRight,
  IconArrowUpRight,
  IconFileInvoice,
  IconReceipt2,
  IconTrendingDown,
  IconTrendingUp,
  IconWallet,
} from "@tabler/icons-react";
import { money, dateText } from "./financeUtils";
import Loader from "../../../component/Loader/Loader";
import "./Finance.css";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchFinanceReportAsync,
  selectFinanceReportData,
  selectFinanceReportLoading,
} from "@/stateManagement/finance/financeReportSlice";
import DateDropDown from "../stockReport/features/components/dateDropDown/DateDropDown";
import { buildQuery } from "../../../utils/queryBuilder";
import PageHeader from "@/component/pageHeader/PageHeader";

const chartColors = ["#4361ee", "#f59e0b", "#16a34a", "#ef4444", "#7c3aed"];

const iconMap = {
  wallet: <IconWallet size={16} stroke={2.1} />,
  "trend-up": <IconTrendingUp size={16} stroke={2.1} />,
  "trend-down": <IconTrendingDown size={16} stroke={2.1} />,
  receipt: <IconReceipt2 size={16} stroke={2.1} />,
  invoice: <IconFileInvoice size={16} stroke={2.1} />,
};

const toneArrow = {
  green: <IconArrowUpRight size={12} stroke={2.6} />,
  red: <IconArrowDownRight size={12} stroke={2.6} />,
  orange: <IconArrowDownRight size={12} stroke={2.6} />,
  blue: <IconArrowUpRight size={12} stroke={2.6} />,
  purple: <IconArrowUpRight size={12} stroke={2.6} />,
  gray: <IconArrowUpRight size={12} stroke={2.6} />,
};

const RECENT_TABS = [
  { key: "transactions", label: "Recent Transactions" },
  { key: "expenses", label: "Recent Expenses" },
];

const toNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

const PieChartSvg = ({ items = [] }) => {
  const [hoveredSlice, setHoveredSlice] = useState(null);
  const cleaned = items
    .map((item, index) => ({
      ...item,
      value: toNumber(item.value),
      color: item.color || chartColors[index % chartColors.length],
    }))
    .filter((item) => item.value > 0);

  const total = cleaned.reduce((sum, item) => sum + item.value, 0);
  const cx = 88;
  const cy = 78;
  const r = 56;

  const polar = (angle) => {
    const radians = ((angle - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(radians), y: cy + r * Math.sin(radians) };
  };

  let startAngle = 0;
  const slices =
    total > 0
      ? cleaned.map((item) => {
          const pctNum = (item.value / total) * 100;
          const angle = (item.value / total) * 360;
          const endAngle = startAngle + angle;
          const start = polar(startAngle);
          const end = polar(endAngle);
          const largeArc = angle > 180 ? 1 : 0;
          const isFullCircle = cleaned.length === 1 || angle >= 359.9;
          const path = isFullCircle
            ? null
            : `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
          const mid = startAngle + angle / 2;
          const labelPos = isFullCircle
            ? { x: cx, y: cy }
            : (() => {
                const radians = ((mid - 90) * Math.PI) / 180;
                const rr = r * 0.62;
                return {
                  x: cx + rr * Math.cos(radians),
                  y: cy + rr * Math.sin(radians),
                };
              })();
          const percent = `${pctNum.toFixed(1)}%`;
          const showInsideLabel = pctNum >= 5;
          const slice = { ...item, path, isFullCircle, labelPos, percent, showInsideLabel };
          startAngle = endAngle;
          return slice;
        })
      : [];

  if (!slices.length) {
    return (
      <svg
        className="finance-pie-svg"
        viewBox="0 0 176 156"
        role="img"
        aria-label="No data pie chart"
      >
        <circle cx="88" cy="78" r="56" fill="#e5e7eb" />
        <text
          x="88"
          y="82"
          textAnchor="middle"
          className="finance-pie-empty-text"
        >
          No data
        </text>
      </svg>
    );
  }

  return (
    <div className="finance-pie-svg-wrap">
      <svg
        className="finance-pie-svg"
        viewBox="0 0 176 156"
        role="img"
        aria-label="Finance pie chart"
      >
        {slices.map((slice) => (
          <g
            key={`${slice.label}-${slice.color}`}
            onMouseEnter={() => setHoveredSlice(slice)}
            onMouseLeave={() => setHoveredSlice(null)}
            style={{ cursor: "pointer" }}
          >
            {slice.isFullCircle ? (
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={slice.color}
                stroke="#ffffff"
                strokeWidth="2"
              >
                <title>{`${slice.label}: ETB ${toNumber(slice.value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${slice.percent})`}</title>
              </circle>
            ) : (
              <path
                d={slice.path}
                fill={slice.color}
                stroke="#ffffff"
                strokeWidth="2"
              >
                <title>{`${slice.label}: ETB ${toNumber(slice.value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${slice.percent})`}</title>
              </path>
            )}
            {slice.showInsideLabel && (
              <text
                x={slice.labelPos.x}
                y={slice.labelPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="finance-pie-percent"
              >
                {slice.percent}
              </text>
            )}
          </g>
        ))}
      </svg>
      {hoveredSlice && (
        <div className="finance-pie-hover-tip">
          <i style={{ background: hoveredSlice.color }} />
          <span>{hoveredSlice.label}</span>
          <strong>{hoveredSlice.percent}</strong>
        </div>
      )}
    </div>
  );
};

const getFinanceStatDestination = (title = "") => {
  const t = String(title).toLowerCase();
  if (t.includes("expense") || t.includes("cash out")) {
    return "/payment-pricing?tab=expense-history";
  }
  if (t.includes("price list")) {
    return "/payment-pricing?tab=price-lists";
  }
  if (t.includes("account")) {
    return "/payment-pricing?tab=payment-accounts";
  }
  return "/payment-pricing?tab=pricing-payment";
};

const StatCard = ({
  icon,
  title,
  value,
  subtitle,
  tone = "blue",
  helperText,
  helperTone,
  to,
}) => {
  const navigate = useNavigate();
  const target = to || getFinanceStatDestination(title);
  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      navigate(target);
    }
  };
  return (
    <article
      className="finance-stat-card finance-stat-card-exact finance-stat-card--clickable"
      role="button"
      tabIndex={0}
      onClick={() => navigate(target)}
      onKeyDown={handleKeyDown}
    >
      <span className={`finance-stat-icon ${tone}`}>{icon}</span>
      <div className="finance-stat-copy finance-stat-copy-exact">
        <small>{title}</small>
        <strong>ETB {toNumber(value).toLocaleString("en-US", {minimumFractionDigits:2,maximumFractionDigits:2})}</strong>
        <p>{subtitle}</p>
        <div className={`finance-stat-helper ${helperTone || tone}`}>
          {toneArrow[helperTone || tone] || toneArrow.gray}
          <span>{helperText || "No previous data"}</span>
        </div>
      </div>
    </article>
  );
};

const PieChartPreview = ({ title, subtitle, items = [], footer }) => {
  const cleaned = items
    .map((item, index) => ({
      ...item,
      value: toNumber(item.value),
      color: item.color || chartColors[index % chartColors.length],
    }))
    .filter((item) => item.value > 0);

  return (
    <article className="finance-chart-card finance-chart-card-exact">
      <header className="finance-chart-head">
        <h3>{title}</h3>
        {subtitle ? (
          <span className="finance-chart-pill">{subtitle}</span>
        ) : (
          <span />
        )}
      </header>
      <div className="finance-pie-layout">
        <PieChartSvg items={cleaned} />
        <ul className="finance-pie-legend finance-pie-legend-exact">
          {(cleaned.length
            ? cleaned
            : [{ label: "No data", value: 0, color: "#e5e7eb" }]
          ).map((item) => (
            <li key={`${item.label}-${item.color}`}>
              <i style={{ background: item.color }} />
              <span>{item.label}</span>
              <strong>{toNumber(item.value).toLocaleString("en-US", {minimumFractionDigits:2,maximumFractionDigits:2})}</strong>
            </li>
          ))}
        </ul>
      </div>
      {footer ? (
        <a className="finance-table-link" href={footer.href || "#"}>
          {footer.label}
        </a>
      ) : null}
    </article>
  );
};

export default function Finance() {
  const dispatch = useDispatch();
  const overview = useSelector(selectFinanceReportData);
  const loading = useSelector(selectFinanceReportLoading);
  const [recentTab, setRecentTab] = useState("transactions");
  const [filter, setFilterState] = useState({ preset: "all" });

  const {
    stats = [],
    charts = [],
    quick_summary: quickSummary = [],
    recent_expenses: recentExpenses = [],
    recent_transactions: recentTransactions = [],
  } = overview || {};

  const chartFooters = useMemo(() => [null, null, null], []);

  // Only the very first load (no cached overview yet) blocks the whole page
  // behind the spinner; a background refresh (e.g. after a payment is
  // registered elsewhere and the user comes back) keeps the last-known
  // numbers visible instead of flashing an empty page.
  const showFullPageLoader = loading || !overview;

  useEffect(() => {
    dispatch(fetchFinanceReportAsync(buildQuery(filter)));
  }, [dispatch, filter]);

  const setFilter = (newFilter) => {
    setFilterState(newFilter);
  };

  const printSummary = () => {
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) return;
    const summaryRows = quickSummary.map((row) => `
      <tr><td>${row.label}</td><td style="text-align:right;font-weight:700">ETB ${Number(row.value || 0).toLocaleString("en-US", {minimumFractionDigits:2, maximumFractionDigits:2})}</td></tr>
    `).join("");
    const statRows = stats.map((stat) => `
      <div style="padding:14px;border:1px solid #e5e7eb;border-radius:8px"><div style="font-size:12px;color:#6b7280">${stat.title}</div><div style="font-size:20px;font-weight:800">ETB ${Number(stat.value || 0).toLocaleString("en-US", {minimumFractionDigits:2, maximumFractionDigits:2})}</div></div>
    `).join("");
    printWindow.document.write(`<!doctype html><html><head><title>Finance Summary</title><style>body{font-family:Arial,sans-serif;padding:32px;color:#111111}h1{margin:0 0 4px}p{color:#666666}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:24px 0}table{width:100%;border-collapse:collapse}td{padding:11px;border-bottom:1px solid #e4e4e7}@media print{body{padding:12px}}</style></head><body><h1>Taza Printing Works — Finance Summary</h1><p>Generated ${new Date().toLocaleString()}</p><div class="stats">${statRows}</div><h2>Quick Summary</h2><table>${summaryRows}</table></body></html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 250);
  };

  const recentRows = recentTab === "transactions" ? recentTransactions : recentExpenses;
  const recentTopSeven = [...recentRows]
    .sort((a, b) => {
      const aDate = new Date(a.date || a.expense_date || a.created_at || 0).getTime();
      const bDate = new Date(b.date || b.expense_date || b.created_at || 0).getTime();
      return bDate - aDate;
    })
    .slice(0, 7);

  return (
    <main
      className="finance-page finance-page-exact"
      style={{
        position: "relative",
        minHeight: showFullPageLoader ? 320 : undefined,
      }}
    >
      {showFullPageLoader && <Loader />}

      <header
        className="finance-page-header finance-page-header-exact"
        aria-label="Breadcrumb"
      >
        <div>
          <div>
            <PageHeader
              title="Finance Overview"
              breadcrumbs={[
                { label: "Home", href: "/reports/finance" },
                { label: "Finance", href: "/reports/finance" },
              ]}
            />
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <a className="finance-btn-secondary" href="/payment-pricing">Manage Payments &amp; Pricing</a>
          <DateDropDown filter={filter} setFilter={setFilter} />
        </div>
      </header>

      <ReportExportToolbar domain="finance" preset={filter.preset} />
      {!showFullPageLoader && (
        <>
          <section className="finance-stat-grid finance-stat-grid-five finance-stat-grid-exact">
            {stats.map((stat) => (
              <StatCard
                key={stat.title}
                icon={iconMap[stat.icon] || <IconWallet size={16} />}
                title={stat.title}
                value={stat.value}
                subtitle={stat.subtitle}
                tone={stat.tone}
                helperText={stat.helper_text}
                helperTone={stat.helper_tone}
              />
            ))}
            {!stats.length && (
              <p className="finance-empty-inline">
                No finance overview data found.
              </p>
            )}
          </section>

          <section className="finance-chart-grid finance-chart-grid-exact">
            {charts.slice(0, 3).map((chart, index) => (
              <PieChartPreview
                key={chart.title}
                title={chart.title}
                subtitle={chart.subtitle}
                items={chart.items}
                footer={chartFooters[index]}
              />
            ))}
          </section>

          <section className="finance-overview-bottom-grid-v2">
            <article className="finance-table-card finance-table-card-exact">
              <nav className="finance-tabs" aria-label="Recent finance activity">
                {RECENT_TABS.map((tab) => (
                  <button key={tab.key} type="button" className={`finance-tab ${recentTab === tab.key ? "active" : ""}`} onClick={() => setRecentTab(tab.key)}>
                    {tab.label}
                  </button>
                ))}
              </nav>
              <div className="finance-table-fit compact">
                {recentTab === "expenses" ? (
                  <table className="finance-table finance-mini-table finance-mini-table-expense">
                    <thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Payment Method</th><th>Amount</th></tr></thead>
                    <tbody>
                      {recentTopSeven.map((item) => <tr key={item.id}><td>{dateText(item.expense_date)}</td><td>{item.description}</td><td>{item.category_name}</td><td>{item.payment_method || "-"}</td><td>{money(item.amount)}</td></tr>)}
                      {!recentTopSeven.length && <tr><td colSpan="5" className="finance-empty">No expense records found.</td></tr>}
                    </tbody>
                  </table>
                ) : (
                  <table className="finance-table finance-mini-table finance-mini-table-transaction">
                    <thead><tr><th>Date</th><th>Type</th><th>Description</th><th>Amount</th><th>Status</th></tr></thead>
                    <tbody>
                      {recentTopSeven.map((item, index) => <tr key={`${item.row_type}-${index}-${item.date}`}><td>{dateText(item.date)}</td><td><span className={item.row_type === "Income" ? "finance-transaction-income" : "finance-transaction-expense"}>{item.row_type}</span></td><td>{item.description}</td><td>{money(item.amount)}</td><td><span className="finance-transaction-complete">{item.status}</span></td></tr>)}
                      {!recentTopSeven.length && <tr><td colSpan="5" className="finance-empty">No transaction records found.</td></tr>}
                    </tbody>
                  </table>
                )}
              </div>
              <div className="finance-card-footer-row">
                <span className="finance-muted-text">Showing the 7 most recent records</span>
                <a className="finance-table-link" href={recentTab === "expenses" ? "/payment-pricing?tab=expense-history" : "/payment-pricing?tab=pricing-payment"}>View All</a>
              </div>
            </article>

            <article className="finance-summary-card finance-quick-summary-card finance-table-card-exact">
              <div className="finance-card-head finance-card-head-exact">
                <h3>Quick Summary</h3>
              </div>
              <dl>
                {quickSummary.map((row) => <div key={row.label}><dt>{row.label}</dt><dd>{money(row.value)}</dd></div>)}
              </dl>
              <div className="finance-summary-actions">
                <button type="button" className="finance-table-link finance-summary-link" onClick={printSummary}>Print Summary</button>
              </div>
            </article>
          </section>
        </>
      )}
    </main>
  );
}
