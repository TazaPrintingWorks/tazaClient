import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowUpRight, Pencil, UserRound } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";

type ClientType = "INDIVIDUAL" | "COMPANY" | "GOVERNMENT" | "NGO";

interface ClientDetail {
  id: string;
  name: string;
  type: ClientType;
  phone: string | null;
  email: string | null;
  tin: string | null;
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
  phone: string;
  email: string;
  tin: string;
  creditLimit: string;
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
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const canUpdate = user?.permissions.includes("clients:update") ?? false;
  const canSetCredit = user?.permissions.includes("clients:credit_limit:write") ?? false;
  const canReadFinancial = user?.permissions.includes("clients:read:financial") ?? false;

  // Load the current profile and its linked order history from the API.
  const clientQuery = useQuery({
    queryKey: ["client", id],
    queryFn: () => apiClient.request<{ data: ClientDetail }>(`/clients/${encodeURIComponent(id)}`),
    enabled: Boolean(id),
  });

  // Persist profile changes through the protected client-update endpoint.
  const updateMutation = useMutation({
    mutationFn: (body: ClientEditForm) => apiClient.request<{ data: Partial<ClientDetail> }>(`/clients/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify({
        name: body.name.trim(),
        type: body.type,
        phone: body.phone.trim() || null,
        email: body.email.trim() || null,
        tin: body.tin.trim() || null,
        ...(canSetCredit ? { creditLimit: body.creditLimit } : {}),
      }),
    }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["client", id] }),
        queryClient.invalidateQueries({ queryKey: ["clients"] }),
      ]);
      setEditOpen(false);
      setEditForm(null);
    },
  });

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
      phone: client.phone ?? "",
      email: client.email ?? "",
      tin: client.tin ?? "",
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
      <div className="page-heading-row">
        <div>
          <Link className="back-link" to="/clients"><ArrowLeft size={16} />{text("clients")}</Link>
          <div className="detail-title">
            <span className="detail-avatar"><UserRound size={20} /></span>
            <h2>{client.name}</h2>
          </div>
          <p>{typeLabel(client.type, text)}</p>
        </div>
        {canUpdate && (
          <button className="secondary-button" type="button" onClick={openEditForm}>
            <Pencil size={15} />{text("editClient")}
          </button>
        )}
      </div>

      {editOpen && editForm && (
        <section className="content-card" aria-labelledby="edit-client-title">
          <div className="card-heading">
            <div>
              <h3 id="edit-client-title">{text("editClient")}</h3>
              <p>{text("clientUpdateHelp")}</p>
            </div>
          </div>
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
                <span>{text("phone")}</span>
                <input autoComplete="tel" maxLength={32} value={editForm.phone} onChange={(event) => setEditForm({ ...editForm, phone: event.target.value })} />
              </label>
              <label>
                <span>{text("email")}</span>
                <input type="email" maxLength={254} autoComplete="email" value={editForm.email} onChange={(event) => setEditForm({ ...editForm, email: event.target.value })} />
              </label>
              <label>
                <span>{text("tin")}</span>
                <input maxLength={40} value={editForm.tin} onChange={(event) => setEditForm({ ...editForm, tin: event.target.value })} />
              </label>
              {canSetCredit && (
                <label>
                  <span>{text("creditLimit")}</span>
                  <input type="number" min="0" step="0.01" value={editForm.creditLimit} onChange={(event) => setEditForm({ ...editForm, creditLimit: event.target.value })} />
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
        </section>
      )}

      <section className="content-card">
        <div className="card-heading"><h3>{text("contact")}</h3></div>
        <dl className="contact-grid">
          <div><dt>{text("phone")}</dt><dd>{client.phone ?? "—"}</dd></div>
          <div><dt>{text("email")}</dt><dd>{client.email ?? "—"}</dd></div>
          <div><dt>{text("tin")}</dt><dd>{client.tin ?? "—"}</dd></div>
          {canReadFinancial && (
            <div><dt>{text("creditLimit")}</dt><dd>{client.creditLimit ?? "0.00"} ETB</dd></div>
          )}
        </dl>
      </section>

      <section className="content-card">
        <div className="card-heading">
          <div><h3>{text("orderHistory")}</h3><p>{client.orders.length}</p></div>
        </div>
        {client.orders.length ? (
          <div className="table-scroll">
            <table className="data-table">
              <thead><tr><th>{text("orderNumber")}</th><th>{text("category")}</th><th>{text("status")}</th><th>{text("deadline")}</th><th /></tr></thead>
              <tbody>
                {client.orders.map((order) => (
                  <tr key={order.id}>
                    <td><Link className="table-primary-link" to={`/orders/${order.id}`}>{order.orderNumber}</Link></td>
                    <td>{order.category.replace(/_/g, " ")}</td>
                    <td><span className={`status-badge status-${order.status.toLowerCase()}`}>{order.status.replace(/_/g, " ")}</span></td>
                    <td>{order.deliveryDeadline ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}</td>
                    <td><Link className="icon-link" to={`/orders/${order.id}`} aria-label={`${order.orderNumber} details`}><ArrowUpRight size={17} /></Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="state-message">{text("noClientOrders")}</p>}
      </section>
    </div>
  );
}
