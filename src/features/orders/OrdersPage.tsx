import { useEffect, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowUpRight, ChevronLeft, ChevronRight, Columns3, List, Search } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";
import { workspaceRoutes } from "../../lib/routes";
import { formatDateForUser } from "../../lib/dateFormat";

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

export function OrdersPage({ language }: { language: Language }) {
  const { user } = useSession();
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get("search")?.trim() ?? "";
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);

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
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const ordersRoute = workspaceRoutes.find((route) => route.path === "/orders");
  const canCreate = user?.permissions.includes("orders:create") ?? false;
  const canReadClients = user?.permissions.includes("clients:read") ?? false;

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

  const errorMessage = ordersQuery.error instanceof ApiError
    ? ordersQuery.error.message
    : ordersQuery.error
      ? text("loadFailed")
      : null;
  const orders = ordersQuery.data?.data ?? [];
  const totalPages = Math.max(1, Math.ceil((ordersQuery.data?.pagination.total ?? 0) / PAGE_SIZE));

  const nowMs = Date.now();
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
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{text("operations")}</p>
          <h2>{text("orders")}</h2>
          <p>{ordersRoute ? text(ordersRoute.descriptionKey) : text("backendContractText")}</p>
        </div>
        <div className="order-header-actions">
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
          {canCreate && <Link className="primary-button" to="/orders/new">{text("newOrder")}</Link>}
        </div>
      </div>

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
              {statusOptions.map((option) => <option key={option} value={option}>{option.replace(/_/g, " ")}</option>)}
            </select>
          </label>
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
          <button className="secondary-button" type="submit">{text("search")}</button>
          <span className="results-count">{ordersQuery.data?.pagination.total ?? 0}</span>
        </form>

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
                    <span>{column.status.replace(/_/g, " ")}</span>
                    <span>{column.items.length}</span>
                  </header>
                  {column.items.map((order) => (
                    <Link className="order-kanban-card" to={`/orders/${order.id}`} key={order.id}>
                      <strong>{order.orderNumber}{order.priority && order.priority !== "NORMAL" ? ` · ${order.priority}` : ""}</strong>
                      {order.title && <small>{order.title}</small>}
                      <small>{order.client.name}</small>
                      <small>{text(order.category === "PRINTING" ? "printing" : order.category === "GARMENT" ? "garmentCategory" : "multiItem")}</small>
                      <small className={isOrderOverdue(order) ? "kanban-overdue" : ""}>
                        {order.deliveryDeadline
                          ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN")
                          : "—"}
                      </small>
                      {user?.permissions.includes("orders:read:financial") && order.totalAmount && (
                        <small>{order.totalAmount} ETB</small>
                      )}
                    </Link>
                  ))}
                </section>
              ))}
            </div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{text("orderNumber")}</th>
                      <th>{text("client")}</th>
                      <th>{text("category")}</th>
                      <th>{text("status")}</th>
                      <th>{text("deadline")}</th>
                      {user?.permissions.includes("orders:read:financial") && <th>{text("total")}</th>}
                      <th><span className="sr-only">{text("openNavigation")}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <Link className="table-primary-link" to={`/orders/${order.id}`}>{order.orderNumber}</Link>
                          {order.title && <small className="table-subline">{order.title}</small>}
                          {order.priority && order.priority !== "NORMAL" && (
                            <small className="table-subline">{text(order.priority === "URGENT" ? "priorityUrgent" : "priorityHigh")}</small>
                          )}
                        </td>
                        <td>{order.client.name}</td>
                        <td>{text(order.category === "PRINTING" ? "printing" : order.category === "GARMENT" ? "garmentCategory" : "multiItem")}</td>
                        <td><span className={`status-badge status-${order.status.toLowerCase()}`}>{order.status.replace(/_/g, " ")}</span></td>
                        <td className={isOrderOverdue(order) ? "kanban-overdue" : ""}>
                          {order.deliveryDeadline ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}
                        </td>
                        {user?.permissions.includes("orders:read:financial") && (
                          <td>{order.totalAmount ? `${order.totalAmount} ETB` : "—"}</td>
                        )}
                        <td><Link className="icon-link" to={`/orders/${order.id}`} aria-label={`${order.orderNumber} details`}><ArrowUpRight size={17} /></Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="pagination-row">
                  <span>{text("pageOf").replace("{page}", String(page)).replace("{total}", String(totalPages))}</span>
                  <div>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((current) => Math.max(1, current - 1))}
                    >
                      <ChevronLeft size={15} />{text("previous")}
                    </button>
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    >
                      {text("next")}<ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )
        ) : (
          <p className="state-message">{overdueOnly ? text("noOverdueOrders") : text("noOrders")}</p>
        )}
      </section>
    </div>
  );
}
