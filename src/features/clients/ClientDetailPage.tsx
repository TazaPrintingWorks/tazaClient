import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight, Pencil } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";

type ClientType = "INDIVIDUAL" | "COMPANY" | "GOVERNMENT" | "NGO";

interface ClientDetail {
  id: string;
  name: string;
  type: ClientType;
  contactPerson?: string | null;
  phone: string | null;
  whatsappHandle?: string | null;
  telegramHandle?: string | null;
  email: string | null;
  address?: string | null;
  tin: string | null;
  notes?: string | null;
  creditLimit?: string;
  createdAt: string;
  updatedAt: string;
  orders: Array<{
    id: string;
    orderNumber: string;
    category: string;
    status: string;
    deliveryDeadline: string | null;
    createdAt: string;
  }>;
}

interface ClientEditForm {
  name: string;
  type: ClientType;
  contactPerson: string;
  phone: string;
  whatsappHandle: string;
  telegramHandle: string;
  email: string;
  address: string;
  tin: string;
  notes: string;
  creditLimit: string;
}

interface ClientStatement {
  clientId: string;
  creditLimit: string;
  summary: {
    totalOrdered: string;
    totalInvoiced: string;
    totalSettled: string;
    pendingCheques: string;
    outstandingBalance: string;
  };
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    orderId: string;
    orderNumber: string;
    kind: "DEPOSIT" | "FINAL";
    amount: string;
    settledAmount: string;
    pendingChequeAmount: string;
    balanceDue: string;
    dueAt: string | null;
    createdAt: string;
  }>;
}

const clientTypes: ClientType[] = ["INDIVIDUAL", "COMPANY", "GOVERNMENT", "NGO"];

// Translate client categories without changing the enum values sent to the API.
function typeLabel(type: ClientType, text: (key: Parameters<typeof translate>[1]) => string) {
  const key = {
    INDIVIDUAL: "individual",
    COMPANY: "company",
    GOVERNMENT: "government",
    NGO: "ngo",
  }[type] as "individual" | "company" | "government" | "ngo";

  return text(key);
}

export function ClientDetailPage({ language }: { language: Language }) {
  const { id = "" } = useParams();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<ClientEditForm | null>(null);
  const [activeTab, setActiveTab] = useState<"orders" | "statement" | "details">("orders");
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const canUpdate = user?.permissions.includes("clients:update") ?? false;
  const canSetCredit = user?.permissions.includes("clients:credit_limit:write") ?? false;
  const canReadFinancial = user?.permissions.includes("clients:read:financial") ?? false;
  const canReadStatement = canReadFinancial && (user?.permissions.includes("orders:read:financial") ?? false);

  // Load the current profile and its linked order history from the API.
  const clientQuery = useQuery({
    queryKey: ["client", id],
    queryFn: () => apiClient.request<{ data: ClientDetail }>(`/clients/${encodeURIComponent(id)}`),
    enabled: Boolean(id),
  });

  const statementQuery = useQuery({
    queryKey: ["client-statement", id],
    queryFn: () => apiClient.request<{ data: ClientStatement }>(`/clients/${encodeURIComponent(id)}/statement`),
    enabled: Boolean(id) && canReadStatement,
  });

  // Persist profile changes through the protected client-update endpoint.
  const updateMutation = useMutation({
    mutationFn: (body: ClientEditForm) => apiClient.request<{ data: Partial<ClientDetail> }>(`/clients/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify({
        name: body.name.trim(),
        type: body.type,
        contactPerson: body.contactPerson.trim() || null,
        phone: body.phone.trim() || null,
        whatsappHandle: body.whatsappHandle.trim() || null,
        telegramHandle: body.telegramHandle.trim() || null,
        email: body.email.trim() || null,
        address: body.address.trim() || null,
        tin: body.tin.trim() || null,
        notes: body.notes.trim() || null,
        ...(canSetCredit ? { creditLimit: body.creditLimit.trim() || "0.00" } : {}),
      }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["client", id] }),
        queryClient.invalidateQueries({ queryKey: ["clients"] }),
      ]);
      setEditOpen(false);
      setEditForm(null);
      showSuccessToast(text("toastClientSaved"));
    },
  });

  const orderPagination = usePagination(clientQuery.data?.data.orders ?? [], 10, id);
  const statementPagination = usePagination(statementQuery.data?.data.invoices ?? [], 10, id);

  const errorMessage = clientQuery.error instanceof ApiError
    ? clientQuery.error.message
    : clientQuery.error
      ? text("loadFailed")
      : null;

  if (clientQuery.isPending) return <p className="state-message">{text("loading")}</p>;
  if (errorMessage || !clientQuery.data) {
    return (
      <div className="state-message state-error" role="alert">
        <p>{errorMessage ?? text("loadFailed")}</p>
        <button className="secondary-button" type="button" onClick={() => void clientQuery.refetch()}>{text("retry")}</button>
      </div>
    );
  }

  const client = clientQuery.data.data;
  const updateError = updateMutation.error instanceof ApiError
    ? updateMutation.error.message
    : updateMutation.error
      ? text("apiUnavailable")
      : null;

  // Copy the loaded profile into local form state when the user opens edit mode.
  function openEditForm() {
    setEditForm({
      name: client.name,
      type: client.type,
      contactPerson: client.contactPerson ?? "",
      phone: client.phone ?? "",
      whatsappHandle: client.whatsappHandle ?? "",
      telegramHandle: client.telegramHandle ?? "",
      email: client.email ?? "",
      address: client.address ?? "",
      tin: client.tin ?? "",
      notes: client.notes ?? "",
      creditLimit: client.creditLimit ?? "0.00",
    });
    updateMutation.reset();
    setEditOpen(true);
  }

  // Submit the form only after the browser's required/email validation succeeds.
  function submitUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editForm) updateMutation.mutate(editForm);
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow={typeLabel(client.type, text)}
        title={client.name}
        subtitle={client.phone ?? undefined}
        backTo="/clients"
        backLabel={text("clients")}
        primaryAction={
          canUpdate ? (
            <button className="secondary-button" type="button" onClick={openEditForm}>
              <Pencil size={15} /> {text("editClient")}
            </button>
          ) : undefined
        }
      />

      <div className="order-section-tabs" role="tablist" aria-label={client.name}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "orders"}
          className={`order-section-tab${activeTab === "orders" ? " active" : ""}`}
          onClick={() => setActiveTab("orders")}
        >
          {text("orderHistory")} ({client.orders.length})
        </button>
        {canReadStatement && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "statement"}
            className={`order-section-tab${activeTab === "statement" ? " active" : ""}`}
            onClick={() => setActiveTab("statement")}
          >
            {text("clientStatement")}
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "details"}
          className={`order-section-tab${activeTab === "details" ? " active" : ""}`}
          onClick={() => setActiveTab("details")}
        >
          {text("contact")}
        </button>
      </div>

      <ActionDrawer
        open={editOpen && editForm !== null}
        title={text("editClient")}
        subtitle={text("clientUpdateHelp")}
        closeLabel={text("closeDialog")}
        onClose={() => setEditOpen(false)}
      >
        {editForm && (
          <form className="data-form" onSubmit={submitUpdate}>
            <div className="form-grid">
              <label>
                <span>{text("clientName")}</span>
                <input required maxLength={200} value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} />
              </label>
              <label>
                <span>{text("clientType")}</span>
                <select value={editForm.type} onChange={(event) => setEditForm({ ...editForm, type: event.target.value as ClientType })}>
                  {clientTypes.map((option) => <option key={option} value={option}>{typeLabel(option, text)}</option>)}
                </select>
              </label>
              <label>
                <span>{text("contactPerson")}</span>
                <input maxLength={160} value={editForm.contactPerson} onChange={(event) => setEditForm({ ...editForm, contactPerson: event.target.value })} />
              </label>
              <label>
                <span>{text("phone")}</span>
                <input autoComplete="tel" maxLength={32} value={editForm.phone} onChange={(event) => setEditForm({ ...editForm, phone: event.target.value })} />
              </label>
              <label>
                <span>{text("whatsappHandle")}</span>
                <input maxLength={80} value={editForm.whatsappHandle} onChange={(event) => setEditForm({ ...editForm, whatsappHandle: event.target.value })} />
              </label>
              <label>
                <span>{text("telegramHandle")}</span>
                <input maxLength={80} value={editForm.telegramHandle} onChange={(event) => setEditForm({ ...editForm, telegramHandle: event.target.value })} />
              </label>
              <label>
                <span>{text("email")}</span>
                <input type="email" maxLength={254} autoComplete="email" value={editForm.email} onChange={(event) => setEditForm({ ...editForm, email: event.target.value })} />
              </label>
              <label>
                <span>{text("address")}</span>
                <input maxLength={300} value={editForm.address} onChange={(event) => setEditForm({ ...editForm, address: event.target.value })} />
              </label>
              <label>
                <span>{text("tin")}</span>
                <input maxLength={40} value={editForm.tin} onChange={(event) => setEditForm({ ...editForm, tin: event.target.value })} />
              </label>
              <label>
                <span>{text("notes")}</span>
                <input maxLength={1000} value={editForm.notes} onChange={(event) => setEditForm({ ...editForm, notes: event.target.value })} />
              </label>
              {canSetCredit && (
                <label>
                  <span>{text("creditLimit")}</span>
                  <input required type="number" min="0" step="0.01" value={editForm.creditLimit} onChange={(event) => setEditForm({ ...editForm, creditLimit: event.target.value })} />
                </label>
              )}
            </div>
            {updateError && <p className="inline-error" role="alert">{updateError}</p>}
            <div className="form-actions">
              <button className="secondary-button" type="button" onClick={() => setEditOpen(false)}>{text("cancel")}</button>
              <button className="primary-button" type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? text("saving") : text("saveChanges")}
              </button>
            </div>
          </form>
        )}
      </ActionDrawer>

      {activeTab === "details" && (
        <section className="content-card">
          <div className="card-heading"><h3>{text("contact")}</h3></div>
          <dl className="contact-grid">
            <div><dt>{text("contactPerson")}</dt><dd>{client.contactPerson ?? "—"}</dd></div>
            <div><dt>{text("phone")}</dt><dd>{client.phone ?? "—"}</dd></div>
            <div><dt>{text("whatsappHandle")}</dt><dd>{client.whatsappHandle ?? "—"}</dd></div>
            <div><dt>{text("telegramHandle")}</dt><dd>{client.telegramHandle ?? "—"}</dd></div>
            <div><dt>{text("email")}</dt><dd>{client.email ?? "—"}</dd></div>
            <div><dt>{text("address")}</dt><dd>{client.address ?? "—"}</dd></div>
            <div><dt>{text("tin")}</dt><dd>{client.tin ?? "—"}</dd></div>
            <div><dt>{text("notes")}</dt><dd>{client.notes ?? "—"}</dd></div>
            {canReadFinancial && (
              <div><dt>{text("creditLimit")}</dt><dd>{client.creditLimit ?? "0.00"} ETB</dd></div>
            )}
          </dl>
        </section>
      )}

      {activeTab === "orders" && (
        <section className="content-card">
          <div className="card-heading">
            <div><h3>{text("orderHistory")}</h3><p>{client.orders.length}</p></div>
          </div>
          {client.orders.length ? (
            <>
              <div className="table-scroll desktop-table-wrap">
                <table className="data-table">
                  <thead><tr><th>{text("orderNumber")}</th><th>{text("category")}</th><th>{text("status")}</th><th>{text("deadline")}</th><th /></tr></thead>
                  <tbody>
                    {orderPagination.pagedItems.map((order) => (
                      <tr key={order.id}>
                        <td><Link className="table-primary-link" to={`/orders/${order.id}`}>{order.orderNumber}</Link></td>
                        <td>{order.category.replace(/_/g, " ")}</td>
                        <td><StatusBadge label={order.status.replace(/_/g, " ")} /></td>
                        <td>{order.deliveryDeadline ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}</td>
                        <td><Link className="icon-link" to={`/orders/${order.id}`} aria-label={`${order.orderNumber} details`}><ArrowUpRight size={17} /></Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mobile-summary-list">
                {orderPagination.pagedItems.map((order) => (
                  <Link className="mobile-summary-card" key={`mobile-order-${order.id}`} to={`/orders/${order.id}`}>
                    <div className="mobile-summary-top">
                      <strong>{order.orderNumber}</strong>
                      <StatusBadge label={order.status.replace(/_/g, " ")} />
                    </div>
                    <div className="mobile-summary-meta">
                      <span>{order.category.replace(/_/g, " ")}</span>
                      <span>{order.deliveryDeadline ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}</span>
                    </div>
                  </Link>
                ))}
              </div>
              <PaginationBar
                language={language}
                page={orderPagination.page}
                totalPages={orderPagination.totalPages}
                onPageChange={orderPagination.setPage}
              />
            </>
          ) : <p className="state-message">{text("noClientOrders")}</p>}
        </section>
      )}

      {activeTab === "statement" && canReadStatement && (
        <section className="content-card">
          <div className="card-heading">
            <div>
              <h3>{text("clientStatement")}</h3>
              <p>{text("clientStatementHelp")}</p>
            </div>
          </div>
          {statementQuery.isPending ? (
            <p className="state-message">{text("loading")}</p>
          ) : statementQuery.error ? (
            <div className="state-message state-error" role="alert">
              <p>{statementQuery.error instanceof ApiError ? statementQuery.error.message : text("loadFailed")}</p>
              <button className="secondary-button" type="button" onClick={() => void statementQuery.refetch()}>
                {text("retry")}
              </button>
            </div>
          ) : statementQuery.data?.data ? (
            <>
              <div className="statement-kpis">
                <div className="statement-kpi-item">
                  <span>{text("totalOrdered")}</span>
                  <strong>{statementQuery.data.data.summary.totalOrdered} ETB</strong>
                </div>
                <div className="statement-kpi-item">
                  <span>{text("totalInvoiced")}</span>
                  <strong>{statementQuery.data.data.summary.totalInvoiced} ETB</strong>
                </div>
                <div className="statement-kpi-item">
                  <span>{text("totalSettled")}</span>
                  <strong>{statementQuery.data.data.summary.totalSettled} ETB</strong>
                </div>
                <div className="statement-kpi-item">
                  <span>{text("pendingCheques")}</span>
                  <strong>{statementQuery.data.data.summary.pendingCheques} ETB</strong>
                </div>
                <div className="statement-kpi-item">
                  <span>{text("outstandingBalance")}</span>
                  <strong>{statementQuery.data.data.summary.outstandingBalance} ETB</strong>
                </div>
              </div>
              {statementQuery.data.data.invoices.length ? (
                <>
                  <div className="table-scroll">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>{text("invoiceNumber")}</th>
                          <th>{text("orderNumber")}</th>
                          <th>{text("invoiceKind")}</th>
                          <th>{text("total")}</th>
                          <th>{text("totalSettled")}</th>
                          <th>{text("balanceDue")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {statementPagination.pagedItems.map((invoice) => (
                          <tr key={invoice.id}>
                            <td>{invoice.invoiceNumber}</td>
                            <td><Link className="table-primary-link" to={`/orders/${invoice.orderId}`}>{invoice.orderNumber}</Link></td>
                            <td>{invoice.kind}</td>
                            <td>{invoice.amount} ETB</td>
                            <td>{invoice.settledAmount} ETB</td>
                            <td>{invoice.balanceDue} ETB</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    language={language}
                    page={statementPagination.page}
                    totalPages={statementPagination.totalPages}
                    onPageChange={statementPagination.setPage}
                  />
                </>
              ) : (
                <p className="state-message">{text("noStatementEntries")}</p>
              )}
            </>
          ) : null}
        </section>
      )}
    </div>
  );
}
