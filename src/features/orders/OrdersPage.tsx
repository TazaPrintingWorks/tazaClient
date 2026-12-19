import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Columns3, Edit3, Eye, List, Plus, RefreshCw, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { formatRemainingCountdown } from "../../components/ui/CountdownAccountabilityWatcher";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language, type TranslationKey } from "../../lib/translations";
import { workspaceRoutes } from "../../lib/routes";
import { formatDateForUser } from "../../lib/dateFormat";
import { OrderRowModals, type OrderModalMode } from "./OrderRowModals";

type OrderCategory = "PRINTING" | "GARMENT" | "MULTI_ITEM";

interface OrderRow {
  id: string;
  orderNumber: string;
  title?: string | null;
  priority?: "NORMAL" | "HIGH" | "URGENT";
  category: OrderCategory;
  status: string;
  deliveryDeadline: string | null;
  createdAt: string;
  client: { id: string; name: string };
  totalAmount?: string;
  paymentStatus?: string;
}

interface OrderListResponse {
  data: OrderRow[];
  pagination: { page: number; pageSize: number; total: number };
}

interface ClientOption {
  id: string;
  name: string;
}

const PAGE_SIZE = 25;

const statusOptions = [
  "PENDING_REVIEW",
  "QUOTED",
  "DEPOSIT_PENDING",
  "DESIGN_QUEUED",
  "DESIGN_IN_PROGRESS",
  "DESIGN_SUBMITTED",
  "AWAITING_DESIGN_APPROVAL",
  "DESIGN_APPROVED",
  "SAMPLE_PRODUCTION",
  "AWAITING_SAMPLE_APPROVAL",
  "SAMPLE_APPROVED",
  "MASS_PRODUCTION",
  "PRODUCTION_COMPLETED",
  "READY_FOR_DELIVERY",
  "DELIVERED_AND_CLOSED",
  "ON_HOLD",
  "CANCELLED",
];

const statusLabelKeys: Record<string, TranslationKey> = {
  PENDING_REVIEW: "statusPendingReview",
  QUOTED: "statusQuoted",
  DEPOSIT_PENDING: "statusDepositPending",
  DESIGN_QUEUED: "statusDesignQueued",
  DESIGN_IN_PROGRESS: "statusDesignInProgress",
  DESIGN_SUBMITTED: "statusDesignSubmitted",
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

export function OrdersPage({ language }: { language: Language }) {
  const { user } = useSession();
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get("search")?.trim() ?? "";
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);

  useEffect(() => {
    const paramSearch = searchParams.get("search")?.trim() ?? "";
    setSearchInput(paramSearch);
    setSearch(paramSearch);
    setPage(1);
  }, [searchParams]);

  const [category, setCategory] = useState<OrderCategory | "">("");
  const [priority, setPriority] = useState<"" | "NORMAL" | "HIGH" | "URGENT">("");
  const [clientId, setClientId] = useState("");
  const [status, setStatus] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [modalOrderId, setModalOrderId] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<OrderModalMode>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const text = (key: TranslationKey) => translate(language, key);
  const ordersRoute = workspaceRoutes.find((route) => route.path === "/orders");
  const canCreate = user?.permissions.includes("orders:create") ?? false;
  const canReadClients = user?.permissions.includes("clients:read") ?? false;
  const canReadFinancial = user?.permissions.includes("orders:read:financial") ?? false;
  const canManageWorkflow = user?.permissions.includes("orders:workflow:manage") ?? false;

  useEffect(() => {
    const timerId = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timerId);
  }, []);

  const clientsQuery = useQuery({
    queryKey: ["clients", "order-filter"],
    queryFn: () => apiClient.request<{ data: ClientOption[] }>("/clients?page=1&pageSize=100"),
    enabled: canReadClients,
  });

  const effectivePageSize = viewMode === "board" ? 100 : PAGE_SIZE;
  const effectivePage = viewMode === "board" ? 1 : page;

  const ordersQuery = useQuery({
    queryKey: ["orders", search, category, priority, clientId, status, overdueOnly, effectivePage, effectivePageSize],
    queryFn: () => {
      const query = new URLSearchParams({
        page: String(effectivePage),
        pageSize: String(effectivePageSize),
      });
      if (search) query.set("search", search);
      if (category) query.set("category", category);
      if (priority) query.set("priority", priority);
      if (clientId) query.set("clientId", clientId);
      if (status) query.set("status", status);
      if (overdueOnly) query.set("overdue", "true");
      return apiClient.request<OrderListResponse>(`/orders?${query.toString()}`);
    },
  });

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setCategory("");
    setPriority("");
    setClientId("");
    setStatus("");
    setOverdueOnly(false);
    setPage(1);
  }

  const hasFilters = Boolean(search || category || priority || clientId || status || overdueOnly);
  const errorMessage = ordersQuery.error instanceof ApiError
    ? ordersQuery.error.message
    : ordersQuery.error
      ? text("loadFailed")
      : null;
  const orders = ordersQuery.data?.data ?? [];
  const totalPages = Math.max(1, Math.ceil((ordersQuery.data?.pagination.total ?? 0) / PAGE_SIZE));

  const isOrderOverdue = (order: OrderRow) =>
    Boolean(
      order.deliveryDeadline &&
        order.status !== "DELIVERED_AND_CLOSED" &&
        order.status !== "CANCELLED" &&
        Date.parse(order.deliveryDeadline) < nowMs,
    );

  const kanbanColumns = statusOptions
    .map((columnStatus) => ({
      status: columnStatus,
      items: orders.filter((order) => order.status === columnStatus),
    }))
    .filter((column) => column.items.length > 0 || column.status === status);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={text("operations")}
        title={text("orders")}
        subtitle={ordersRoute ? text(ordersRoute.descriptionKey) : text("backendContractText")}
        secondaryActions={(
          <div className="view-toggle-group" role="group" aria-label={text("orders")}>
            <button
              type="button"
              className={viewMode === "list" ? "active" : ""}
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
            >
              <List size={15} aria-hidden="true" />
              {text("listView")}
            </button>
            <button
              type="button"
              className={viewMode === "board" ? "active" : ""}
              aria-pressed={viewMode === "board"}
              onClick={() => setViewMode("board")}
            >
              <Columns3 size={15} aria-hidden="true" />
              {text("kanbanView")}
            </button>
          </div>
        )}
        primaryAction={canCreate ? (
          <Link className="primary-button" to="/orders/new"><Plus size={16} /> {text("newOrder")}</Link>
        ) : undefined}
      />

      <section className="content-card">
        <form className="orders-toolbar" onSubmit={submitSearch}>
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">{text("searchOrders")}</span>
            <input
              type="search"
              value={searchInput}
              maxLength={120}
              placeholder={text("searchOrdersPlaceholder")}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </label>
          <label className="filter-field">
            <span className="sr-only">{text("status")}</span>
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{text("allStatuses")}</option>
              {statusOptions.map((option) => (
                <option key={option} value={option}>
                  {statusLabelKeys[option] ? text(statusLabelKeys[option]) : option.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            <span className="sr-only">{text("category")}</span>
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value as OrderCategory | "");
                setPage(1);
              }}
            >
              <option value="">{text("allCategories")}</option>
              <option value="PRINTING">{text("printing")}</option>
              <option value="GARMENT">{text("garmentCategory")}</option>
              <option value="MULTI_ITEM">{text("multiItem")}</option>
            </select>
          </label>
          <button
            type="button"
            className="secondary-button"
            aria-expanded={moreFiltersOpen}
            onClick={() => setMoreFiltersOpen((open) => !open)}
          >
            <SlidersHorizontal size={14} aria-hidden="true" /> {text("moreFiltersLabel")}
          </button>
          <button className="secondary-button" type="submit">{text("search")}</button>
          {hasFilters && (
            <button type="button" className="text-button" onClick={resetFilters}>
              {text("resetFiltersLabel")}
            </button>
          )}
          <span className="results-count">{ordersQuery.data?.pagination.total ?? 0}</span>
        </form>

        {moreFiltersOpen && (
          <div className="orders-toolbar" style={{ marginTop: "10px" }}>
            <label className="filter-field">
              <span className="sr-only">{text("orderPriority")}</span>
              <select
                value={priority}
                onChange={(event) => {
                  setPriority(event.target.value as "" | "NORMAL" | "HIGH" | "URGENT");
                  setPage(1);
                }}
              >
                <option value="">{text("allPriorities")}</option>
                <option value="NORMAL">{text("priorityNormal")}</option>
                <option value="HIGH">{text("priorityHigh")}</option>
                <option value="URGENT">{text("priorityUrgent")}</option>
              </select>
            </label>
            {canReadClients && (
              <label className="filter-field">
                <span className="sr-only">{text("client")}</span>
                <select
                  value={clientId}
                  onChange={(event) => {
                    setClientId(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{text("allClients")}</option>
                  {(clientsQuery.data?.data ?? []).map((client) => (
                    <option key={client.id} value={client.id}>{client.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="orders-checkbox-filter">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(event) => {
                  setOverdueOnly(event.target.checked);
                  setPage(1);
                }}
              />
              <span>{text("overdueOnly")}</span>
            </label>
          </div>
        )}

        {ordersQuery.isPending ? (
          <p className="state-message">{text("loading")}</p>
        ) : errorMessage ? (
          <div className="state-message state-error" role="alert">
            <p>{errorMessage}</p>
            <button className="secondary-button" type="button" onClick={() => void ordersQuery.refetch()}>
              {text("retry")}
            </button>
          </div>
        ) : orders.length ? (
          viewMode === "board" ? (
            <div className="order-kanban-board" aria-label={text("kanbanView")}>
              {kanbanColumns.map((column) => (
                <section className="order-kanban-column" key={column.status}>
                  <header className="order-kanban-column-header">
                    <span>{statusLabelKeys[column.status] ? text(statusLabelKeys[column.status]) : column.status.replace(/_/g, " ")}</span>
                    <span>{column.items.length}</span>
                  </header>
                  {column.items.map((order) => (
                    <Link className="order-kanban-card" to={`/orders/${order.id}`} key={order.id}>
                      <strong>{order.orderNumber}{order.priority && order.priority !== "NORMAL" ? ` · ${order.priority}` : ""}</strong>
                      {order.title && <small>{order.title}</small>}
                      <small>{order.client.name}</small>
                      <small className={isOrderOverdue(order) ? "kanban-overdue" : ""}>
                        {order.deliveryDeadline
                          ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN")
                          : "—"}
                      </small>
                      {canReadFinancial && order.totalAmount && (
                        <small>{order.totalAmount} ETB</small>
                      )}
                    </Link>
                  ))}
                </section>
              ))}
            </div>
          ) : (
            <>
              <div className="table-scroll desktop-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{text("orderNumber")}</th>
                      <th>{text("client")}</th>
                      <th>{text("status")}</th>
                      <th>{text("deadline")}</th>
                      {canReadFinancial && <th>{text("total")}</th>}
                      <th>{text("actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => {
                      const isTerminal =
                        order.status === "DELIVERED_AND_CLOSED" || order.status === "CANCELLED";
                      const countdown = !isTerminal
                        ? formatRemainingCountdown(order.deliveryDeadline, nowMs, language)
                        : null;
                      return (
                        <tr key={order.id}>
                          <td>
                            <Link className="table-primary-link" to={`/orders/${order.id}`}>{order.orderNumber}</Link>
                            {(order.title || (order.priority && order.priority !== "NORMAL")) && (
                              <small className="table-subline">
                                {order.title ?? ""}
                                {order.title && order.priority && order.priority !== "NORMAL" ? " · " : ""}
                                {order.priority && order.priority !== "NORMAL"
                                  ? text(order.priority === "URGENT" ? "priorityUrgent" : "priorityHigh")
                                  : ""}
                              </small>
                            )}
                          </td>
                          <td>
                            <span>{order.client.name}</span>
                            <small className="table-subline">
                              {text(order.category === "PRINTING" ? "printing" : order.category === "GARMENT" ? "garmentCategory" : "multiItem")}
                            </small>
                          </td>
                          <td>
                            <StatusBadge
                              label={statusLabelKeys[order.status] ? text(statusLabelKeys[order.status]) : order.status.replace(/_/g, " ")}
                            />
                          </td>
                          <td className={isOrderOverdue(order) ? "kanban-overdue" : ""}>
                            <span>
                              {order.deliveryDeadline ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}
                            </span>
                            {countdown && (
                              <small className={`table-subline countdown-pill ${countdown.overdue ? "overdue" : ""}`}>
                                {countdown.overdue ? countdown.text : `${text("countdownRemainingLabel")}: ${countdown.text}`}
                              </small>
                            )}
                          </td>
                          {canReadFinancial && (
                            <td>{order.totalAmount ? `${order.totalAmount} ETB` : "—"}</td>
                          )}
                          <td>
                            <div className="user-icon-actions">
                              <button
                                type="button"
                                className="secondary-button user-icon-btn"
                                title={text("viewOrderDetails")}
                                aria-label={text("viewOrderDetails")}
                                onClick={() => {
                                  setModalOrderId(order.id);
                                  setModalMode("view");
                                }}
                              >
                                <Eye size={15} />
                              </button>
                              {canCreate && order.status === "PENDING_REVIEW" && (
                                <button
                                  type="button"
                                  className="secondary-button user-icon-btn"
                                  title={text("editJobOrder")}
                                  aria-label={text("editJobOrder")}
                                  onClick={() => {
                                    setModalOrderId(order.id);
                                    setModalMode("edit");
                                  }}
                                >
                                  <Edit3 size={15} />
                                </button>
                              )}
                              {!isTerminal && (
                                <button
                                  type="button"
                                  className="secondary-button user-icon-btn"
                                  title={text("updateOrderStatus")}
                                  aria-label={text("updateOrderStatus")}
                                  onClick={() => {
                                    setModalOrderId(order.id);
                                    setModalMode("update");
                                  }}
                                >
                                  <RefreshCw size={15} />
                                </button>
                              )}
                              {canManageWorkflow && !isTerminal && (
                                <button
                                  type="button"
                                  className="secondary-button user-icon-btn danger-outline-btn"
                                  title={text("cancelJobOrder")}
                                  aria-label={text("cancelJobOrder")}
                                  onClick={() => {
                                    setModalOrderId(order.id);
                                    setModalMode("cancel");
                                  }}
                                >
                                  <Trash2 size={15} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mobile-summary-list">
                {orders.map((order) => (
                  <Link className="mobile-summary-card" to={`/orders/${order.id}`} key={`mobile-${order.id}`}>
                    <div className="mobile-summary-card-head">
                      <strong>{order.orderNumber}{order.title ? ` · ${order.title}` : ""}</strong>
                      <StatusBadge
                        label={statusLabelKeys[order.status] ? text(statusLabelKeys[order.status]) : order.status.replace(/_/g, " ")}
                      />
                    </div>
                    <div className="mobile-summary-card-meta">
                      <span>{order.client.name}</span>
                      <span>{text(order.category === "PRINTING" ? "printing" : order.category === "GARMENT" ? "garmentCategory" : "multiItem")}</span>
                      {order.deliveryDeadline && (
                        <span className={isOrderOverdue(order) ? "kanban-overdue" : ""}>
                          {formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN")}
                        </span>
                      )}
                      {canReadFinancial && order.totalAmount && <strong>{order.totalAmount} ETB</strong>}
                    </div>
                  </Link>
                ))}
              </div>

              <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )
        ) : (
          <p className="state-message">{overdueOnly ? text("noOverdueOrders") : text("noOrders")}</p>
        )}
      </section>

      <OrderRowModals
        orderId={modalOrderId}
        mode={modalMode}
        language={language}
        statusLabelKeys={statusLabelKeys}
        onClose={() => {
          setModalMode(null);
          setModalOrderId(null);
        }}
      />
    </div>
  );
}
