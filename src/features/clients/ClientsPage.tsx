import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus, Search, UserRound } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";

type ClientType = "INDIVIDUAL" | "COMPANY" | "GOVERNMENT" | "NGO";

interface ClientRecord {
  id: string;
  name: string;
  type: ClientType;
  phone: string | null;
  email: string | null;
  tin: string | null;
  creditLimit?: string;
  createdAt: string;
}

interface ClientListResponse {
  data: ClientRecord[];
  pagination: { page: number; pageSize: number; total: number };
}

const PAGE_SIZE = 20;
const clientTypes: ClientType[] = ["INDIVIDUAL", "COMPANY", "GOVERNMENT", "NGO"];

// Keep the API enum values unchanged and translate only their visible labels.
function typeLabel(
  type: ClientType,
  text: (key: Parameters<typeof translate>[1]) => string,
) {
  const key = {
    INDIVIDUAL: "individual",
    COMPANY: "company",
    GOVERNMENT: "government",
    NGO: "ngo",
  }[type] as "individual" | "company" | "government" | "ngo";

  return text(key);
}

export function ClientsPage({ language }: { language: Language }) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<ClientType | "">("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<ClientType>("COMPANY");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [tin, setTin] = useState("");
  const [creditLimit, setCreditLimit] = useState("0.00");
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const canCreate = user?.permissions.includes("clients:create") ?? false;
  const canSetCredit = user?.permissions.includes("clients:credit_limit:write") ?? false;

  // Build a predictable query string so search, type, and page changes are cache-safe.
  const clientsQuery = useQuery({
    queryKey: ["clients", query, typeFilter, page],
    queryFn: () => {
      const parameters = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (query) parameters.set("search", query);
      if (typeFilter) parameters.set("type", typeFilter);
      return apiClient.request<ClientListResponse>(`/clients?${parameters.toString()}`);
    },
  });

  // Save the new client and refresh every cached client list after success.
  const createMutation = useMutation({
    mutationFn: (body: {
      name: string;
      type: ClientType;
      phone?: string;
      email?: string;
      tin?: string;
      creditLimit?: string;
    }) => apiClient.request<{ data: ClientRecord }>("/clients", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      setName("");
      setPhone("");
      setEmail("");
      setTin("");
      setCreditLimit("0.00");
      setPage(1);
      setFormOpen(false);
    },
  });

  // Apply a search only when the user submits the search form.
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  }

  // Send only optional values that the user actually entered.
  function submitClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    createMutation.mutate({
      name: name.trim(),
      type,
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      ...(email.trim() ? { email: email.trim() } : {}),
      ...(tin.trim() ? { tin: tin.trim() } : {}),
      ...(canSetCredit ? { creditLimit } : {}),
    });
  }

  const queryError = clientsQuery.error instanceof ApiError
    ? clientsQuery.error.message
    : clientsQuery.error
      ? text("loadFailed")
      : null;
  const mutationError = createMutation.error instanceof ApiError
    ? createMutation.error.message
    : createMutation.error
      ? text("apiUnavailable")
      : null;
  const totalPages = Math.max(1, Math.ceil((clientsQuery.data?.pagination.total ?? 0) / PAGE_SIZE));

  return (
    <div className="page-stack">
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{text("operations")}</p>
          <h2>{text("clients")}</h2>
          <p>{text("clientDirectoryDescription")}</p>
        </div>
        {canCreate && (
          <button
            className="primary-button"
            type="button"
            onClick={() => setFormOpen((open) => !open)}
          >
            <Plus size={17} aria-hidden="true" />
            {text("newClient")}
          </button>
        )}
      </div>

      {formOpen && (
        <section className="content-card" aria-labelledby="create-client-title">
          <div className="card-heading">
            <div>
              <h3 id="create-client-title">{text("createClient")}</h3>
              <p>{text("clientCreateHelp")}</p>
            </div>
          </div>
          <form className="data-form" onSubmit={submitClient}>
            <div className="form-grid">
              <label>
                <span>{text("clientName")}</span>
                <input required maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
              </label>
              <label>
                <span>{text("clientType")}</span>
                <select value={type} onChange={(event) => setType(event.target.value as ClientType)}>
                  {clientTypes.map((option) => (
                    <option key={option} value={option}>{typeLabel(option, text)}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>{text("phone")}</span>
                <input autoComplete="tel" maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} />
              </label>
              <label>
                <span>{text("email")}</span>
                <input type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <label>
                <span>{text("tin")}</span>
                <input maxLength={40} value={tin} onChange={(event) => setTin(event.target.value)} />
              </label>
              {canSetCredit && (
                <label>
                  <span>{text("creditLimit")}</span>
                  <input type="number" min="0" step="0.01" value={creditLimit} onChange={(event) => setCreditLimit(event.target.value)} />
                </label>
              )}
            </div>
            {mutationError && <p className="inline-error" role="alert">{mutationError}</p>}
            <div className="form-actions">
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  createMutation.reset();
                }}
              >
                {text("cancel")}
              </button>
              <button className="primary-button" type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? text("creating") : text("save")}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="content-card">
        <form className="client-toolbar" onSubmit={submitSearch}>
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">{text("searchClients")}</span>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={text("searchClients")} />
          </label>
          <label className="filter-field">
            <span className="sr-only">{text("filterByClientType")}</span>
            <select
              value={typeFilter}
              onChange={(event) => {
                setTypeFilter(event.target.value as ClientType | "");
                setPage(1);
              }}
            >
              <option value="">{text("allClientTypes")}</option>
              {clientTypes.map((option) => (
                <option key={option} value={option}>{typeLabel(option, text)}</option>
              ))}
            </select>
          </label>
          <button className="secondary-button" type="submit">{text("search")}</button>
          <span className="results-count">{clientsQuery.data?.pagination.total ?? 0}</span>
        </form>

        {clientsQuery.isPending ? (
          <p className="state-message">{text("loading")}</p>
        ) : queryError ? (
          <div className="state-message state-error" role="alert">
            <p>{queryError}</p>
            <button className="secondary-button" type="button" onClick={() => void clientsQuery.refetch()}>{text("retry")}</button>
          </div>
        ) : clientsQuery.data?.data.length ? (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{text("client")}</th>
                    <th>{text("clientType")}</th>
                    <th>{text("phone")}</th>
                    <th>{text("tin")}</th>
                    {user?.permissions.includes("clients:read:financial") && <th>{text("creditLimit")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {clientsQuery.data.data.map((client) => (
                    <tr key={client.id}>
                      <td>
                        <Link className="table-primary-link" to={`/clients/${client.id}`}>
                          <span className="table-avatar"><UserRound size={15} /></span>
                          {client.name}
                        </Link>
                      </td>
                      <td>{typeLabel(client.type, text)}</td>
                      <td>{client.phone ?? "—"}</td>
                      <td>{client.tin ?? "—"}</td>
                      {user?.permissions.includes("clients:read:financial") && (
                        <td>{client.creditLimit ? `${client.creditLimit} ETB` : "0.00 ETB"}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination-row">
              <span>{text("pageOf").replace("{page}", String(page)).replace("{total}", String(totalPages))}</span>
              <div>
                <button className="secondary-button" type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
                  <ChevronLeft size={15} />{text("previous")}
                </button>
                <button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>
                  {text("next")}<ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="state-message">{text("noClients")}</p>
        )}
      </section>
    </div>
  );
}
