import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarClock,
  ChartNoAxesCombined,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Factory,
  PackageOpen,
} from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import type { WorkspaceRoute } from "../../lib/routes";
import { ApiError, apiClient, type DashboardSummary } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";

export function DashboardPage({ language }: { language: Language }) {
  const { user } = useSession();
  const text = (key: Parameters<typeof translate>[1]) =>
    translate(language, key);
  const dashboardQuery = useQuery({
    queryKey: ["dashboard", user?.id],
    queryFn: () => apiClient.request<{ data: DashboardSummary }>("/dashboard/summary"),
    staleTime: 20_000,
    refetchInterval: 60_000,
  });
  const summary = dashboardQuery.data?.data;
  const errorMessage = dashboardQuery.error instanceof ApiError
    ? dashboardQuery.error.message
    : dashboardQuery.error
      ? text("loadFailed")
      : null;
  const scopeKey = summary?.scope === "DESIGN"
    ? "dashboardDesign"
    : summary?.scope === "ACCOUNTING"
      ? "dashboardAccounting"
      : summary?.scope === "PRINTING"
        ? "dashboardPrinting"
        : summary?.scope === "GARMENT"
          ? "dashboardGarment"
          : summary?.scope === "ADMINISTRATION"
            ? "dashboardAdministration"
            : "dashboardManagement";
  const dateLabel = new Intl.DateTimeFormat(
    language === "am" ? "am-ET" : "en-ET",
    { dateStyle: "full", timeZone: "Africa/Addis_Ababa" },
  ).format(new Date());
  const kpis = summary ? [
    { key: "activeOrders" as const, value: summary.kpis.activeOrders, icon: ClipboardList, tone: "slate" },
    { key: "pendingApproval" as const, value: summary.kpis.pendingApproval, icon: ClipboardCheck, tone: "amber" },
    { key: "inProduction" as const, value: summary.kpis.inProduction, icon: Factory, tone: "emerald" },
    { key: "dueToday" as const, value: summary.kpis.dueToday, icon: CalendarClock, tone: "crimson" },
  ] : [];
  const productionBars = summary ? [
    { key: "printingWork" as const, value: summary.productionOverview.printing },
    { key: "garmentWork" as const, value: summary.productionOverview.garment },
    { key: "sampleWork" as const, value: summary.productionOverview.samples },
  ] : [];
  const maxProductionValue = Math.max(1, ...productionBars.map((item) => item.value));

  return (
    <div className="page-stack dashboard-page">
      <div className="page-heading-row dashboard-heading">
        <div>
          <p className="page-eyebrow">{text("operations")}</p>
          <h2>
            {language === "en"
              ? `Welcome, ${user?.fullName}`
              : `እንኳን ደህና መጡ፣ ${user?.fullName}`}
          </h2>
          <p>{text(scopeKey)} <span className="dashboard-date-separator">·</span> {dateLabel}</p>
        </div>
        {user?.permissions.includes("orders:create") && (
          <Link className="primary-button" to="/orders/new">
            {text("newOrder")} <ArrowUpRight size={16} />
          </Link>
        )}
      </div>

      {dashboardQuery.isPending ? (
        <section className="content-card dashboard-loading" role="status">
          <span className="loading-mark" />
          <p>{text("loading")}</p>
        </section>
      ) : errorMessage ? (
        <section className="content-card state-message state-error" role="alert">
          <p>{errorMessage}</p>
          <button className="secondary-button" type="button" onClick={() => void dashboardQuery.refetch()}>
            {text("retry")}
          </button>
        </section>
      ) : summary ? (
        <>
          <section className="dashboard-kpi-grid" aria-label={text("dashboard") + " KPIs"}>
            {kpis.map((item) => {
              const Icon = item.icon;
              return (
                <article className="dashboard-kpi-card" key={item.key}>
                  <div className={`dashboard-kpi-icon tone-${item.tone}`}><Icon size={19} /></div>
                  <div className="dashboard-kpi-copy">
                    <span>{text(item.key)}</span>
                    <strong>{item.value.toLocaleString(language === "am" ? "am-ET" : "en-ET")}</strong>
                  </div>
                </article>
              );
            })}
          </section>

          <div className="dashboard-main-grid">
            <section className="content-card dashboard-production-card">
              <div className="card-heading">
                <div>
                  <p className="page-eyebrow">{text("operations")}</p>
                  <h3>{text("productionOverview")}</h3>
                </div>
                <span className="dashboard-card-icon"><Factory size={18} /></span>
              </div>
              <div className="production-bars">
                {productionBars.map((item) => (
                  <div className="production-bar-row" key={item.key}>
                    <div className="production-bar-label">
                      <span>{text(item.key)}</span>
                      <strong>{item.value.toLocaleString()}</strong>
                    </div>
                    <div className="production-bar-track" role="img" aria-label={`${text(item.key)}: ${item.value}`}>
                      <span style={{ width: `${(item.value / maxProductionValue) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              {productionBars.every((item) => item.value === 0) && (
                <p className="dashboard-empty-inline"><CheckCircle2 size={16} /> {text("noProductionOrders")}</p>
              )}
            </section>

            <section className="content-card dashboard-attention-card">
              <div className="card-heading">
                <div>
                  <p className="page-eyebrow">{text("operations")}</p>
                  <h3>{text("ordersRequiringAttention")}</h3>
                </div>
                <span className="dashboard-card-icon"><Clock3 size={18} /></span>
              </div>
              {summary.capabilities.orderAttention ? (
                summary.attention.length ? (
                  <div className="dashboard-attention-list">
                    {summary.attention.map((item) => (
                      <Link className="dashboard-attention-item" to={`/orders/${item.id}`} key={item.id}>
                        <span className="attention-item-marker" />
                        <span className="attention-item-copy">
                          <strong>{item.orderNumber} <small>{item.clientName}</small></strong>
                          <span>{item.status.replace(/_/g, " ")}</span>
                        </span>
                        <span className="attention-item-date">
                          {item.deliveryDeadline
                            ? new Date(item.deliveryDeadline).toLocaleDateString(language === "am" ? "am-ET" : "en-ET", { timeZone: "Africa/Addis_Ababa" })
                            : "—"}
                        </span>
                        <ArrowUpRight size={15} />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="dashboard-empty-inline"><CheckCircle2 size={16} /> {text("noAttentionItems")}</p>
                )
              ) : (
                <p className="dashboard-empty-inline"><PackageOpen size={16} /> {text("orderQueueUnavailable")}</p>
              )}
            </section>
          </div>

          <div className="dashboard-footnote">
            <span>{text("dashboardPartialNotice")}</span>
            <small>{text("generatedAt")}: {new Date(summary.generatedAt).toLocaleTimeString(language === "am" ? "am-ET" : "en-ET", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" })}</small>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function UnavailableModulePage({
  language,
  route,
}: {
  language: Language;
  route: WorkspaceRoute;
}) {
  const text = (key: Parameters<typeof translate>[1]) =>
    translate(language, key);
  return (
    <div className="module-placeholder">
      <div className="placeholder-index">
        MODULE · {route.path.slice(1).toUpperCase()}
      </div>
      <div className="placeholder-symbol">
        <ChartNoAxesCombined size={25} />
      </div>
      <p className="page-eyebrow">{text("operations")}</p>
      <h2>{text("moduleUnavailableTitle")}</h2>
      <p>{text(route.descriptionKey)}</p>
    </div>
  );
}

export function NotFoundPage({ language }: { language: Language }) {
  const text = (key: Parameters<typeof translate>[1]) =>
    translate(language, key);
  return (
    <main className="blocked-page">
      <div className="blocked-card">
        <p className="overline">404 · TAZA OPERATIONS</p>
        <h1>{text("notFound")}</h1>
        <p className="access-description">{text("notFoundDescription")}</p>
        <Link className="primary-button" to="/dashboard">
          {text("returnHome")}
        </Link>
      </div>
    </main>
  );
}
