import { useQuery } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  CirclePause,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  Factory,
  PackageOpen,
  Palette,
  PlayCircle,
  Plus,
  ReceiptText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusBadge } from "../../components/ui/StatusBadge";
import type { WorkspaceRoute } from "../../lib/routes";
import { ApiError, apiClient, type DashboardSummary } from "../../lib/api";
import { translate, type Language, type TranslationKey } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";

function formatNumber(value: number, language: Language): string {
  return value.toLocaleString(language === "am" ? "am-ET" : "en-ET");
}

function KpiCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: "slate" | "amber" | "emerald" | "crimson";
}) {
  return (
    <article className="dashboard-kpi-card">
      <div className={`dashboard-kpi-icon tone-${tone}`}><Icon size={19} aria-hidden="true" /></div>
      <div className="dashboard-kpi-copy">
        <span>{label}</span>
        <strong>{value.toLocaleString()}</strong>
      </div>
    </article>
  );
}

const orderStatusLabelKey: Record<string, TranslationKey> = {
  PENDING_REVIEW: "statusPendingReview",
  QUOTED: "statusQuoted",
  DEPOSIT_PENDING: "statusDepositPending",
  DESIGN_QUEUED: "statusDesignQueued",
  DESIGN_IN_PROGRESS: "statusDesignInProgress",
  AWAITING_DESIGN_APPROVAL: "statusAwaitingDesignApproval",
  DESIGN_APPROVED: "statusDesignApproved",
  SAMPLE_PRODUCTION: "statusSampleProduction",
  AWAITING_SAMPLE_APPROVAL: "statusAwaitingSampleApproval",
  SAMPLE_APPROVED: "statusSampleApproved",
  MASS_PRODUCTION: "statusMassProduction",
  PRODUCTION_COMPLETED: "statusProductionCompleted",
  READY_FOR_DELIVERY: "statusReadyForDelivery",
  DELIVERED_AND_CLOSED: "statusDeliveredAndClosed",
  ON_HOLD: "statusOnHold",
  CANCELLED: "statusCancelled",
};

const ticketStatusHintKey: Record<string, TranslationKey> = {
  QUEUED: "actionTicketStartHint",
  ASSIGNED: "actionTicketStartHint",
  IN_PROGRESS: "actionTicketLogOutputHint",
  PAUSED: "actionTicketResumeHint",
};

export function DashboardPage({ language }: { language: Language }) {
  const { user } = useSession();
  const text = (key: TranslationKey) => translate(language, key);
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
    : summary?.scope === "OPERATIONS"
      ? "dashboardOperations"
      : summary?.scope === "ACCOUNTING"
        ? "dashboardAccounting"
        : summary?.scope === "PRINTING"
          ? "dashboardPrinting"
          : summary?.scope === "GARMENT"
            ? "dashboardGarment"
            : summary?.scope === "ADMINISTRATION"
              ? "dashboardAdministration"
              : "dashboardManagement";

  const dateLabel = formatDateForUser(
    new Date(),
    language,
    user?.preferences.calendarMode ?? "GREGORIAN",
    "fullDate",
  );

  const commonManagerCards = summary ? [
    { key: "activeOrders" as const, value: summary.kpis.activeOrders, icon: ClipboardList, tone: "slate" as const },
    { key: "pendingApproval" as const, value: summary.kpis.pendingApproval, icon: ClipboardCheck, tone: "amber" as const },
    { key: "inProduction" as const, value: summary.kpis.inProduction, icon: Factory, tone: "emerald" as const },
    { key: "dueToday" as const, value: summary.kpis.dueToday, icon: CalendarClock, tone: "crimson" as const },
  ] : [];

  const roleCards = summary?.scope === "OPERATIONS" && summary.roleData?.operations
    ? [
        { label: text("activeProductionTickets"), value: summary.roleData.operations.activeTickets, icon: Factory, tone: "slate" as const },
        { label: text("pausedProductionTickets"), value: summary.roleData.operations.pausedTickets, icon: CirclePause, tone: "crimson" as const },
        { label: text("pendingApproval"), value: summary.kpis.pendingApproval, icon: ClipboardCheck, tone: "amber" as const },
        { label: text("dueToday"), value: summary.kpis.dueToday, icon: CalendarClock, tone: "emerald" as const },
      ]
    : summary?.scope === "DESIGN" && summary.roleData?.designer
      ? [
          { label: text("assignedDesigns"), value: summary.roleData.designer.assignedCount, icon: Palette, tone: "slate" as const },
          { label: text("awaitingDesignReview"), value: summary.roleData.designer.awaitingApproval, icon: ClipboardCheck, tone: "amber" as const },
          { label: text("designDueSoon"), value: summary.roleData.designer.dueSoon, icon: CalendarClock, tone: "crimson" as const },
        ]
      : summary && (summary.scope === "PRINTING" || summary.scope === "GARMENT") && summary.roleData?.floor
        ? [
            { label: text("myOpenTickets"), value: summary.roleData.floor.myTicketCount, icon: ClipboardList, tone: "slate" as const },
            { label: text("queuedTickets"), value: summary.roleData.floor.queued, icon: Clock3, tone: "amber" as const },
            { label: text("ticketsInProgress"), value: summary.roleData.floor.inProgress, icon: PlayCircle, tone: "emerald" as const },
            { label: text("pausedTickets"), value: summary.roleData.floor.paused, icon: CirclePause, tone: "crimson" as const },
          ]
        : summary?.scope === "ACCOUNTING" && summary.roleData?.accounting
          ? [
              { label: text("uninvoicedCompletions"), value: summary.roleData.accounting.uninvoicedCompletions, icon: ReceiptText, tone: "slate" as const },
              { label: text("pendingDepositInvoices"), value: summary.roleData.accounting.pendingDepositInvoices, icon: ClipboardCheck, tone: "amber" as const },
              { label: text("chequesInTransit"), value: summary.roleData.accounting.chequesInTransit, icon: Banknote, tone: "emerald" as const },
              { label: text("overdueInvoices"), value: summary.roleData.accounting.overdueInvoices, icon: CalendarClock, tone: "crimson" as const },
            ]
          : summary?.scope === "ADMINISTRATION" && summary.roleData?.administration
            ? [
                { label: text("totalStaffAccounts"), value: summary.roleData.administration.totalUsers, icon: Users, tone: "slate" as const },
                { label: text("activeStaffAccounts"), value: summary.roleData.administration.activeUsers, icon: ShieldCheck, tone: "emerald" as const },
                { label: text("inactiveStaffAccounts"), value: summary.roleData.administration.inactiveUsers, icon: CirclePause, tone: "amber" as const },
                { label: text("activeOrders"), value: summary.kpis.activeOrders, icon: ClipboardList, tone: "slate" as const },
              ]
            : commonManagerCards.map((item) => ({ ...item, label: text(item.key) }));

  const productionBars = summary ? [
    { key: "printingWork" as const, value: summary.productionOverview.printing },
    { key: "garmentWork" as const, value: summary.productionOverview.garment },
    { key: "sampleWork" as const, value: summary.productionOverview.samples },
  ] : [];
  const maxProductionValue = Math.max(1, ...productionBars.map((item) => item.value));

  // Pick a single unambiguous primary CTA matching the signed-in user's role.
  const primaryDashboardAction = (() => {
    if (summary?.scope === "DESIGN") {
      return <Link className="primary-button" to="/design-queue">{text("openDesignQueueCta")} <ArrowUpRight size={16} /></Link>;
    }
    if (summary?.scope === "PRINTING" || summary?.scope === "GARMENT") {
      return <Link className="primary-button" to="/floor-tickets">{text("openTicketQueue")} <ArrowUpRight size={16} /></Link>;
    }
    if (summary?.scope === "ACCOUNTING") {
      return <Link className="primary-button" to="/billing">{text("openBilling")} <ArrowUpRight size={16} /></Link>;
    }
    if (summary?.scope === "ADMINISTRATION") {
      return <Link className="primary-button" to="/users">{text("manageStaffAccounts")} <ArrowUpRight size={16} /></Link>;
    }
    if (user?.permissions.includes("orders:create")) {
      return <Link className="primary-button" to="/orders/new"><Plus size={16} /> {text("newOrder")}</Link>;
    }
    if (summary?.scope === "OPERATIONS") {
      return <Link className="primary-button" to="/floor-tickets">{text("openTicketQueue")} <ArrowUpRight size={16} /></Link>;
    }
    return null;
  })();

  return (
    <div className="page-stack dashboard-page">
      <PageHeader
        eyebrow={text("operations")}
        title={language === "en" ? `Welcome, ${user?.fullName}` : `እንኳን ደህና መጡ፣ ${user?.fullName}`}
        subtitle={`${text(scopeKey)} · ${dateLabel}`}
        primaryAction={primaryDashboardAction}
      />

      {dashboardQuery.isPending ? (
        <section className="content-card dashboard-loading" role="status"><span className="loading-mark" /><p>{text("loading")}</p></section>
      ) : errorMessage ? (
        <section className="content-card state-message state-error" role="alert">
          <p>{errorMessage}</p>
          <button className="secondary-button" type="button" onClick={() => void dashboardQuery.refetch()}>{text("retry")}</button>
        </section>
      ) : summary ? (
        <>
          <section className="dashboard-kpi-grid" aria-label={text("dashboard") + " KPIs"}>
            {roleCards.map((item, index) => (
              <KpiCard key={`${item.label}-${index}`} label={item.label} value={item.value} icon={item.icon} tone={item.tone} />
            ))}
          </section>

          {summary.scope === "DESIGN" && summary.roleData?.designer && (
            <section className="content-card dashboard-role-card">
              <div className="card-heading">
                <div><p className="page-eyebrow">{text("designQueue")}</p><h3>{text("myDesignWork")}</h3></div>
                <Palette size={19} aria-hidden="true" />
              </div>
              {summary.roleData.designer.orders.length ? (
                <div className="dashboard-role-list">
                  {summary.roleData.designer.orders.map((order) => {
                    const actionHint = order.status === "DESIGN_QUEUED"
                      ? text("actionDesignStartHint")
                      : order.status === "DESIGN_IN_PROGRESS"
                        ? text("actionDesignUploadHint")
                        : text("actionWaitingClient");
                    return (
                      <Link className="dashboard-role-list-item" to={`/orders/${order.id}`} key={order.id}>
                        <span>
                          <strong>{order.orderNumber} · {order.clientName}</strong>
                          <small>{actionHint} · {text("approvalRevision")} {order.designRevisions + 1}</small>
                        </span>
                        <StatusBadge label={text(orderStatusLabelKey[order.status] ?? "status")} />
                        <small>{order.deliveryDeadline ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}</small>
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className="dashboard-empty-inline"><CheckCircle2 size={16} /> {text("noDesignQueueItems")}</p>
              )}
            </section>
          )}

          {(summary.scope === "PRINTING" || summary.scope === "GARMENT") && summary.roleData?.floor && (
            <section className="content-card dashboard-role-card">
              <div className="card-heading">
                <div>
                  <p className="page-eyebrow">{summary.scope === "PRINTING" ? text("largeFormat") : text("garment")}</p>
                  <h3>{text(summary.roleData.floor.workspaceMode === "LEAD" ? "floorTeamQueue" : "myFloorTickets")}</h3>
                </div>
                <Factory size={19} aria-hidden="true" />
              </div>
              <div className="dashboard-floor-summary">
                <span>{text("completedToday")}: <strong>{summary.roleData.floor.completedToday}</strong></span>
                <Link to="/floor-tickets">{text("openTicketQueue")} <ArrowUpRight size={15} /></Link>
              </div>
              {summary.roleData.floor.tickets.length ? (
                <div className="dashboard-role-list">
                  {summary.roleData.floor.tickets.map((ticket) => (
                    <Link className="dashboard-role-list-item" to={`/floor-tickets/${ticket.id}`} key={ticket.id}>
                      <span>
                        <strong>{ticket.orderNumber} · {ticket.description}</strong>
                        <small>
                          {text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")} · {ticket.targetQuantity} {ticket.unit}
                          {ticketStatusHintKey[ticket.status] ? ` · ${text(ticketStatusHintKey[ticket.status])}` : ""}
                        </small>
                        {ticket.pauseReason && <small className="danger-text">{ticket.pauseReason}</small>}
                      </span>
                      <StatusBadge label={ticket.status.replace(/_/g, " ")} />
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="dashboard-empty-inline"><CheckCircle2 size={16} /> {text("noOpenTickets")}</p>
              )}
            </section>
          )}

          {summary.scope === "ACCOUNTING" && summary.roleData?.accounting && (
            <section className="content-card dashboard-role-card">
              <div className="card-heading">
                <div><p className="page-eyebrow">{text("billing")}</p><h3>{text("receivablesOverview")}</h3></div>
                <ReceiptText size={19} aria-hidden="true" />
              </div>
              <div className="dashboard-finance-summary">
                <div>
                  <span>{text("outstandingAmount")}</span>
                  <strong>{summary.roleData.accounting.outstandingAmount.toLocaleString(language === "am" ? "am-ET" : "en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB</strong>
                </div>
                <div className="ui-page-header-actions">
                  {user?.permissions.includes("clients:read") && (
                    <Link className="secondary-button" to="/clients">{text("clients")}</Link>
                  )}
                  <Link className="primary-button" to="/billing">{text("openBilling")} <ArrowUpRight size={15} /></Link>
                </div>
              </div>
            </section>
          )}

          {summary.scope === "ADMINISTRATION" && summary.roleData?.administration && (
            <section className="content-card dashboard-role-card">
              <div className="card-heading">
                <div><p className="page-eyebrow">{text("userManagement")}</p><h3>{text("staffByRole")}</h3></div>
                <Users size={19} aria-hidden="true" />
              </div>
              <div className="dashboard-admin-roles">
                {summary.roleData.administration.usersByRole.map((entry) => (
                  <div key={entry.role}><span>{entry.role.replace(/_/g, " ")}</span><strong>{entry.count}</strong></div>
                ))}
              </div>
              <div className="dashboard-shortcut-row">
                <Link className="secondary-button" to="/users">{text("openUsersLabel")} <ArrowUpRight size={15} /></Link>
                {user?.permissions.includes("audit:read") && (
                  <Link className="secondary-button" to="/audit-log">{text("openAuditLabel")}</Link>
                )}
                {user?.permissions.includes("settings:read") && (
                  <Link className="secondary-button" to="/settings">{text("openSettingsLabel")}</Link>
                )}
              </div>
            </section>
          )}

          {summary.scope === "OPERATIONS" && summary.roleData?.operations && (
            <div className="dashboard-main-grid">
              <section className="content-card dashboard-role-card">
                <div className="card-heading">
                  <div><p className="page-eyebrow">{text("production")}</p><h3>{text("operationsWorkQueue")}</h3></div>
                  <Factory size={19} aria-hidden="true" />
                </div>
                <div className="dashboard-admin-roles operations-ticket-counts">
                  {summary.roleData.operations.ticketGroups.map((group) => (
                    <div key={group.status}><span>{group.status.replace(/_/g, " ")}</span><strong>{formatNumber(group.count, language)}</strong></div>
                  ))}
                </div>
                {summary.roleData.operations.tickets.length ? (
                  <div className="dashboard-role-list">
                    {summary.roleData.operations.tickets.map((ticket) => (
                      <Link className="dashboard-role-list-item" to={`/floor-tickets/${ticket.id}`} key={ticket.id}>
                        <span>
                          <strong>{ticket.orderNumber} · {ticket.clientName}</strong>
                          <small>{ticket.description} · {ticket.floorScope}</small>
                          {ticket.pauseReason && <small className="danger-text">{ticket.pauseReason}</small>}
                        </span>
                        <StatusBadge label={ticket.status.replace(/_/g, " ")} />
                        <ArrowUpRight size={15} aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="dashboard-empty-inline"><CheckCircle2 size={16} /> {text("noOpenTickets")}</p>
                )}
              </section>

              {summary.capabilities.orderAttention && (
                <section className="content-card dashboard-attention-card">
                  <div className="card-heading">
                    <div><p className="page-eyebrow">{text("operations")}</p><h3>{text("actionNeededToday")}</h3></div>
                    <Clock3 size={18} aria-hidden="true" />
                  </div>
                  {summary.attention.length ? (
                    <div className="dashboard-attention-list">
                      {summary.attention.map((item) => (
                        <Link className="dashboard-attention-item" to={`/orders/${item.id}`} key={item.id}>
                          <span className="attention-item-marker" />
                          <span className="attention-item-copy">
                            <strong>{item.orderNumber} <small>{item.clientName}</small></strong>
                            <span>{text(orderStatusLabelKey[item.status] ?? "status")}</span>
                          </span>
                          <span className="attention-item-date">{item.deliveryDeadline ? formatDateForUser(item.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}</span>
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="dashboard-empty-inline"><CheckCircle2 size={16} /> {text("noAttentionItems")}</p>
                  )}
                  <div className="dashboard-shortcut-row">
                    {user?.permissions.includes("inventory:read") && (
                      <Link className="secondary-button" to="/inventory">{text("openInventoryLabel")}</Link>
                    )}
                    {user?.permissions.includes("orders:read") && (
                      <Link className="secondary-button" to="/orders">{text("orders")}</Link>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}

          {summary.scope === "MANAGEMENT" && (
            <div className="dashboard-main-grid">
              <section className="content-card dashboard-production-card">
                <div className="card-heading"><div><p className="page-eyebrow">{text("operations")}</p><h3>{text("productionOverview")}</h3></div><span className="dashboard-card-icon"><Factory size={18} /></span></div>
                <div className="production-bars">
                  {productionBars.map((item) => (
                    <div className="production-bar-row" key={item.key}>
                      <div className="production-bar-label"><span>{text(item.key)}</span><strong>{formatNumber(item.value, language)}</strong></div>
                      <div className="production-bar-track" role="img" aria-label={`${text(item.key)}: ${item.value}`}><span style={{ width: `${(item.value / maxProductionValue) * 100}%` }} /></div>
                    </div>
                  ))}
                </div>
                {productionBars.every((item) => item.value === 0) && <p className="dashboard-empty-inline"><CheckCircle2 size={16} /> {text("noProductionOrders")}</p>}
              </section>

              <section className="content-card dashboard-attention-card">
                <div className="card-heading"><div><p className="page-eyebrow">{text("operations")}</p><h3>{text("actionNeededToday")}</h3></div><span className="dashboard-card-icon"><Clock3 size={18} /></span></div>
                {summary.capabilities.orderAttention ? (
                  summary.attention.length ? (
                    <div className="dashboard-attention-list">
                      {summary.attention.map((item) => (
                        <Link className="dashboard-attention-item" to={`/orders/${item.id}`} key={item.id}>
                          <span className="attention-item-marker" />
                          <span className="attention-item-copy">
                            <strong>{item.orderNumber} <small>{item.clientName}</small></strong>
                            <span>{text(orderStatusLabelKey[item.status] ?? "status")}</span>
                          </span>
                          <span className="attention-item-date">{item.deliveryDeadline ? formatDateForUser(item.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}</span>
                          <ArrowUpRight size={15} aria-hidden="true" />
                        </Link>
                      ))}
                    </div>
                  ) : <p className="dashboard-empty-inline"><CheckCircle2 size={16} /> {text("noAttentionItems")}</p>
                ) : <p className="dashboard-empty-inline"><PackageOpen size={16} /> {text("orderQueueUnavailable")}</p>}
              </section>

              {summary.capabilities.inventoryAlerts && summary.roleData?.management && (
                <section className="content-card dashboard-role-card dashboard-inventory-alerts">
                  <div className="card-heading">
                    <div><p className="page-eyebrow">{text("inventory")}</p><h3>{text("lowStockAlerts")}</h3></div>
                    <Link className="secondary-button" to="/inventory">{text("openInventoryLabel")}</Link>
                  </div>
                  {summary.roleData.management.inventoryAlerts.length ? (
                    <div className="dashboard-role-list">
                      {summary.roleData.management.inventoryAlerts.map((item) => (
                        <div className="dashboard-role-list-item" key={`${item.itemName}-${item.locationName}`}>
                          <span><strong>{item.itemName}</strong><small>{item.locationName} · {text("reorderLevel")}: {item.reorderLevel} {item.unit}</small></span>
                          <StatusBadge label={`${item.available} ${item.unit}`} tone="crimson" icon="warning" />
                        </div>
                      ))}
                    </div>
                  ) : <p className="dashboard-empty-inline"><CheckCircle2 size={16} /> {text("noLowStockAlerts")}</p>}
                </section>
              )}

              {summary.roleData?.accountingSummary && (
                <section className="content-card dashboard-role-card">
                  <div className="card-heading"><div><p className="page-eyebrow">{text("billing")}</p><h3>{text("receivablesOverview")}</h3></div><Banknote size={19} aria-hidden="true" /></div>
                  <div className="dashboard-finance-summary">
                    <div>
                      <span>{text("outstandingAmount")}</span>
                      <strong>{summary.roleData.accountingSummary.outstandingAmount.toLocaleString(language === "am" ? "am-ET" : "en-ET", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB</strong>
                    </div>
                    <Link className="secondary-button" to="/billing">{text("overdueInvoices")}: {summary.roleData.accountingSummary.overdueInvoices}</Link>
                  </div>
                </section>
              )}
            </div>
          )}

          <div className="dashboard-footnote">
            <span>{summary.scope === "MANAGEMENT" ? text("managerDashboardNotice") : summary.scope === "OPERATIONS" ? text("operationsDashboardNotice") : text("roleDashboardNotice")}</span>
            <small>{text("generatedAt")}: {formatDateForUser(summary.generatedAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "time")}</small>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function UnavailableModulePage({ language, route }: { language: Language; route: WorkspaceRoute }) {
  const text = (key: TranslationKey) => translate(language, key);
  return (
    <div className="module-placeholder">
      <div className="placeholder-index">MODULE · {route.path.slice(1).toUpperCase()}</div>
      <div className="placeholder-symbol"><Factory size={25} /></div>
      <p className="page-eyebrow">{text("operations")}</p>
      <h2>{text("moduleUnavailableTitle")}</h2>
      <p>{text(route.descriptionKey)}</p>
    </div>
  );
}

export function NotFoundPage({ language }: { language: Language }) {
  const text = (key: TranslationKey) => translate(language, key);
  return (
    <main className="blocked-page">
      <div className="blocked-card">
        <p className="overline">404 · TAZA OPERATIONS</p><h1>{text("notFound")}</h1><p className="access-description">{text("notFoundDescription")}</p>
        <Link className="primary-button" to="/dashboard">{text("returnHome")}</Link>
      </div>
    </main>
  );
}
