import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus, Search, Upload, UserRound } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { PageHeader } from "../../components/ui/PageHeader";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";

type ClientType = "INDIVIDUAL" | "COMPANY" | "GOVERNMENT" | "NGO";

interface ClientRecord {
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
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState<ClientType>("COMPANY");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappHandle, setWhatsappHandle] = useState("");
  const [telegramHandle, setTelegramHandle] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [tin, setTin] = useState("");
  const [notes, setNotes] = useState("");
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
      contactPerson?: string;
      phone?: string;
      whatsappHandle?: string;
      telegramHandle?: string;
      email?: string;
      address?: string;
      tin?: string;
      notes?: string;
      creditLimit?: string;
    }) => apiClient.request<{ data: ClientRecord }>("/clients", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      setName("");
      setContactPerson("");
      setPhone("");
      setWhatsappHandle("");
      setTelegramHandle("");
      setEmail("");
      setAddress("");
      setTin("");
      setNotes("");
      setCreditLimit("0.00");
      setPage(1);
      setFormOpen(false);
      showSuccessToast(text("toastClientSaved"));
    },
  });

  const importMutation = useMutation({
    mutationFn: () => {
      const lines = csvText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      const dataLines = lines.length && /^name\s*,/i.test(lines[0]) ? lines.slice(1) : lines;
      const rows = dataLines.map((line) => {
        const [rowName = "", rowType = "COMPANY", rowPhone = "", rowEmail = "", rowTin = "", rowCredit = ""] = line
          .split(",")
          .map((cell) => cell.trim());
        const normalizedType = rowType.toUpperCase() as ClientType;
        return {
          name: rowName,
          type: clientTypes.includes(normalizedType) ? normalizedType : "COMPANY",
          ...(rowPhone ? { phone: rowPhone } : {}),
          ...(rowEmail ? { email: rowEmail } : {}),
          ...(rowTin ? { tin: rowTin } : {}),
          ...(canSetCredit && rowCredit ? { creditLimit: rowCredit } : {}),
        };
      });
      return apiClient.request<{ data: { importedCount: number } }>("/clients/import", {
        method: "POST",
        body: JSON.stringify({ rows }),
      });
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["clients"] });
      setCsvText("");
      setImportNotice(`${text("importSuccess")}: ${result.data.importedCount}`);
      setPage(1);
      showSuccessToast(`${text("importSuccess")}: ${result.data.importedCount}`);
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
      ...(contactPerson.trim() ? { contactPerson: contactPerson.trim() } : {}),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      ...(whatsappHandle.trim() ? { whatsappHandle: whatsappHandle.trim() } : {}),
      ...(telegramHandle.trim() ? { telegramHandle: telegramHandle.trim() } : {}),
      ...(email.trim() ? { email: email.trim() } : {}),
      ...(address.trim() ? { address: address.trim() } : {}),
      ...(tin.trim() ? { tin: tin.trim() } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(canSetCredit ? { creditLimit: creditLimit.trim() || "0.00" } : {}),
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
      <PageHeader
        eyebrow={text("operations")}
        title={text("clients")}
        subtitle={text("clientDirectoryDescription")}
        secondaryActions={
          canCreate ? (
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                setImportNotice("");
                setImportOpen(true);
              }}
            >
              <Upload size={17} aria-hidden="true" />
              {text("bulkImportCsv")}
            </button>
          ) : undefined
        }
        primaryAction={
          canCreate ? (
            <button
              className="primary-button"
              type="button"
              onClick={() => setFormOpen(true)}
            >
              <Plus size={17} aria-hidden="true" />
              {text("newClient")}
            </button>
          ) : undefined
        }
      />

      <ActionDrawer
        open={importOpen && canCreate}
        title={text("bulkImportCsv")}
        subtitle={text("importRowsHelpClients")}
        closeLabel={text("closeDialog")}
        onClose={() => setImportOpen(false)}
      >
        <form
          className="data-form"
          onSubmit={(event) => {
            event.preventDefault();
            setImportNotice("");
            importMutation.mutate();
          }}
        >
          <label>
            <span>CSV</span>
            <textarea
              required
              rows={5}
              placeholder="Abebe Trading,COMPANY,+251911223344,abebe@example.com,0011223344,5000.00"
              value={csvText}
              onChange={(event) => setCsvText(event.target.value)}
            />
          </label>
          {importMutation.error && (
            <p className="inline-error" role="alert">
              {importMutation.error instanceof ApiError ? importMutation.error.message : text("saveFailed")}
            </p>
          )}
          {importNotice && <p className="form-feedback success" role="status">{importNotice}</p>}
          <div className="form-actions">
            <button className="secondary-button" type="button" onClick={() => setImportOpen(false)}>
              {text("cancel")}
            </button>
            <button className="primary-button" type="submit" disabled={importMutation.isPending || !csvText.trim()}>
              {importMutation.isPending ? text("saving") : text("importAction")}
            </button>
          </div>
        </form>
      </ActionDrawer>

      <ActionDrawer
        open={formOpen && canCreate}
        title={text("createClient")}
        subtitle={text("clientCreateHelp")}
        closeLabel={text("closeDialog")}
        onClose={() => {
          setFormOpen(false);
          createMutation.reset();
        }}
      >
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
              <span>{text("contactPerson")}</span>
              <input maxLength={160} value={contactPerson} onChange={(event) => setContactPerson(event.target.value)} />
            </label>
            <label>
              <span>{text("phone")}</span>
              <input autoComplete="tel" maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} />
            </label>
            <label>
              <span>{text("whatsappHandle")}</span>
              <input maxLength={80} value={whatsappHandle} onChange={(event) => setWhatsappHandle(event.target.value)} />
            </label>
            <label>
              <span>{text("telegramHandle")}</span>
              <input maxLength={80} value={telegramHandle} onChange={(event) => setTelegramHandle(event.target.value)} />
            </label>
            <label>
              <span>{text("email")}</span>
              <input type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label>
              <span>{text("address")}</span>
              <input maxLength={300} value={address} onChange={(event) => setAddress(event.target.value)} />
            </label>
            <label>
              <span>{text("tin")}</span>
              <input maxLength={40} value={tin} onChange={(event) => setTin(event.target.value)} />
            </label>
            <label>
              <span>{text("notes")}</span>
              <input maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
            {canSetCredit && (
              <label>
                <span>{text("creditLimit")}</span>
                <input required type="number" min="0" step="0.01" value={creditLimit} onChange={(event) => setCreditLimit(event.target.value)} />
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
      </ActionDrawer>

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
            <div className="table-scroll desktop-table-wrap">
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
            <div className="mobile-summary-list">
              {clientsQuery.data.data.map((client) => (
                <Link className="mobile-summary-card" key={`mobile-client-${client.id}`} to={`/clients/${client.id}`}>
                  <div className="mobile-summary-top">
                    <div>
                      <strong>{client.name}</strong>
                      <small className="table-subline">{typeLabel(client.type, text)}</small>
                    </div>
                  </div>
                  <div className="mobile-summary-meta">
                    <span>{client.phone ?? "—"}</span>
                    {client.tin && <span>{text("tin")}: {client.tin}</span>}
                    {user?.permissions.includes("clients:read:financial") && (
                      <span>{client.creditLimit ? `${client.creditLimit} ETB` : "0.00 ETB"}</span>
                    )}
                  </div>
                </Link>
              ))}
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
