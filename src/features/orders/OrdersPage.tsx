import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowUpRight, Search } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";
import { workspaceRoutes } from "../../lib/routes";
import { formatDateForUser } from "../../lib/dateFormat";

interface OrderRow {
  id: string;
  orderNumber: string;
  category: "PRINTING" | "GARMENT" | "MULTI_ITEM";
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
  const [status, setStatus] = useState("");
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const ordersRoute = workspaceRoutes.find((route) => route.path === "/orders");
  const canCreate = user?.permissions.includes("orders:create") ?? false;

  const ordersQuery = useQuery({
    queryKey: ["orders", status],
    queryFn: () => {
      const query = new URLSearchParams({ page: "1", pageSize: "100" });
      if (status) query.set("status", status);
      return apiClient.request<OrderListResponse>(`/orders?${query.toString()}`);
    },
  });

  const errorMessage = ordersQuery.error instanceof ApiError
    ? ordersQuery.error.message
    : ordersQuery.error
      ? text("loadFailed")
      : null;

  return (
    <div className="page-stack">
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{text("operations")}</p>
          <h2>{text("orders")}</h2>
          <p>{ordersRoute ? text(ordersRoute.descriptionKey) : text("backendContractText")}</p>
        </div>
        {canCreate && <Link className="primary-button" to="/orders/new">{text("newOrder")}</Link>}
      </div>

      <section className="content-card">
        <div className="table-toolbar">
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">{text("searchOrders")}</span>
            <select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">{text("allStatuses")}</option>
              {statusOptions.map((option) => <option key={option} value={option}>{option.replace(/_/g, " ")}</option>)}
            </select>
          </label>
          <span className="results-count">{ordersQuery.data?.pagination.total ?? 0}</span>
        </div>

        {ordersQuery.isPending ? (
          <p className="state-message">{text("loading")}</p>
        ) : errorMessage ? (
          <div className="state-message state-error" role="alert">
            <p>{errorMessage}</p>
            <button className="secondary-button" type="button" onClick={() => void ordersQuery.refetch()}>
              {text("retry")}
            </button>
          </div>
        ) : ordersQuery.data?.data.length ? (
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
                {ordersQuery.data.data.map((order) => (
                  <tr key={order.id}>
                    <td><Link className="table-primary-link" to={`/orders/${order.id}`}>{order.orderNumber}</Link></td>
                    <td>{order.client.name}</td>
                    <td>{text(order.category === "PRINTING" ? "printing" : order.category === "GARMENT" ? "garmentCategory" : "multiItem")}</td>
                    <td><span className={`status-badge status-${order.status.toLowerCase()}`}>{order.status.replace(/_/g, " ")}</span></td>
                    <td>{order.deliveryDeadline ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}</td>
                    {user?.permissions.includes("orders:read:financial") && (
                      <td>{order.totalAmount ? `${order.totalAmount} ETB` : "—"}</td>
                    )}
                    <td><Link className="icon-link" to={`/orders/${order.id}`} aria-label={`${order.orderNumber} details`}><ArrowUpRight size={17} /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="state-message">{text("noOrders")}</p>
        )}
      </section>
    </div>
  );
}
