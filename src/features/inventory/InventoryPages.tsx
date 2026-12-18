import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowLeftRight, Boxes, ChevronDown, ClipboardCheck, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import {
  ApiError,
  apiClient,
  openProtectedFile,
  uploadBinaryFile,
  type FloorInventoryData,
  type InventoryBalanceData,
  type InventoryItemData,
  type InventoryLocationData,
  type InventoryOverviewData,
  type InventoryRequestData,
  type InventorySupplierData,
  type InventoryTransferData,
  type MassTicketData,
} from "../../lib/api";
import { translate, type Language } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";

type InventoryAction = "approve" | "reject";
type InventoryTransferDecision = "receive" | "reject";

function useInventoryText(language: Language) {
  return (key: Parameters<typeof translate>[1]) => translate(language, key);
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function InventoryPage({ language }: { language: Language }) {
  const text = useInventoryText(language);
  const { user } = useSession();
  const queryClient = useQueryClient();
  const canManage = user?.permissions.includes("inventory:manage") ?? false;
  const canApprove = user?.permissions.includes("inventory:approve") ?? false;
  const canManageTicketMaterials = user?.permissions.includes("inventory:workflow:manage") ?? false;
  const canViewFinancialCost = user?.permissions.includes("orders:read:financial") ?? false;
  const [activeTab, setActiveTab] = useState<"balances" | "movements" | "transfers" | "damage" | "counts" | "tickets">("balances");
  const [drawerAction, setDrawerAction] = useState<
    null | "stockIn" | "transfer" | "damage" | "count" | "createItem" | "createLocation" | "createSupplier" | "importCsv"
  >(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const overviewQuery = useQuery({
    queryKey: ["inventory", "overview"],
    queryFn: () => apiClient.request<{ data: InventoryOverviewData }>("/inventory/overview"),
  });
  const ticketQuery = useQuery({
    queryKey: ["inventory", "mass-tickets"],
    queryFn: () => apiClient.request<{ data: MassTicketData[] }>("/inventory/mass-tickets"),
    enabled: canManageTicketMaterials,
  });
  const overview = overviewQuery.data?.data;
  const error = overviewQuery.error
    ? getErrorMessage(overviewQuery.error, text("loadFailed"))
    : null;
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      queryClient.invalidateQueries({ queryKey: ["production"] }),
    ]);
  };

  if (overviewQuery.isPending) {
    return <section className="content-card state-message" role="status">{text("loading")}</section>;
  }
  if (error || !overview) {
    return (
      <section className="content-card state-message state-error" role="alert">
        <p>{error ?? text("loadFailed")}</p>
        <button className="secondary-button" type="button" onClick={() => void overviewQuery.refetch()}>
          {text("retry")}
        </button>
      </section>
    );
  }

  const lowStockCount = overview.balances.filter((balance) => balance.lowStock).length;
  const pendingDamage = overview.damageRequests.filter((r) => r.status === "PENDING").length;
  const pendingCounts = overview.stockCounts.filter((r) => r.status === "PENDING").length;
  const inTransitTransfers = overview.transfers.filter((t) => t.status === "IN_TRANSIT").length;
  const massTicketsCount = ticketQuery.data?.data.length ?? 0;

  const closeDrawerAndRefresh = async () => {
    setDrawerAction(null);
    showSuccessToast(text("toastStockSaved"));
    await invalidate();
  };

  const drawerTitle =
    drawerAction === "stockIn"
      ? text("stockIn")
      : drawerAction === "transfer"
        ? text("inventoryTransfers")
        : drawerAction === "damage"
          ? text("reportDamage")
          : drawerAction === "count"
            ? text("stockCount")
            : drawerAction === "createItem"
              ? text("addMaterial")
              : drawerAction === "createLocation"
                ? text("createLocation")
                : drawerAction === "createSupplier"
                  ? text("addSupplier")
                  : drawerAction === "importCsv"
                    ? text("bulkImportCsv")
                    : "";

  return (
    <div className="page-stack inventory-page">
      <PageHeader
        eyebrow={text("operations")}
        title={text("inventoryTitle")}
        subtitle={text("inventoryDescription")}
        secondaryActions={
          <div className="inventory-header-secondary">
            {lowStockCount > 0 && (
              <StatusBadge label={`${lowStockCount} ${text("lowStockItems")}`} tone="amber" icon="warning" />
            )}
            {canManage && (
              <div className="more-menu-wrap">
                <button
                  type="button"
                  className="secondary-button"
                  aria-expanded={moreOpen}
                  onClick={() => setMoreOpen((open) => !open)}
                >
                  {text("moreActionsLabel")} <ChevronDown size={15} aria-hidden="true" />
                </button>
                {moreOpen && (
                  <div className="more-menu-popover" role="menu">
                    {(
                      [
                        ["transfer", text("inventoryTransfers")],
                        ["damage", text("reportDamage")],
                        ["count", text("stockCount")],
                        ["createItem", text("addMaterial")],
                        ["createLocation", text("createLocation")],
                        ["createSupplier", text("addSupplier")],
                        ["importCsv", text("bulkImportCsv")],
                      ] as const
                    ).map(([action, label]) => (
                      <button
                        key={action}
                        type="button"
                        role="menuitem"
                        className="more-menu-item"
                        onClick={() => {
                          setMoreOpen(false);
                          setDrawerAction(action);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        }
        primaryAction={
          canManage ? (
            <button type="button" className="primary-button" onClick={() => { setMoreOpen(false); setDrawerAction("stockIn"); }}>
              <Plus size={16} aria-hidden="true" /> {text("stockIn")}
            </button>
          ) : undefined
        }
      />

      <div className="order-section-tabs" role="tablist" aria-label={text("inventoryTitle")}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "balances"}
          className={`order-section-tab${activeTab === "balances" ? " active" : ""}`}
          onClick={() => setActiveTab("balances")}
        >
          {text("stockBalances")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "movements"}
          className={`order-section-tab${activeTab === "movements" ? " active" : ""}`}
          onClick={() => setActiveTab("movements")}
        >
          {text("tabMovementsLedger")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "transfers"}
          className={`order-section-tab${activeTab === "transfers" ? " active" : ""}`}
          onClick={() => setActiveTab("transfers")}
        >
          {text("tabTransfers")}{inTransitTransfers > 0 ? ` (${inTransitTransfers})` : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "damage"}
          className={`order-section-tab${activeTab === "damage" ? " active" : ""}`}
          onClick={() => setActiveTab("damage")}
        >
          {text("tabDamageRequests")}{pendingDamage > 0 ? ` (${pendingDamage})` : ""}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "counts"}
          className={`order-section-tab${activeTab === "counts" ? " active" : ""}`}
          onClick={() => setActiveTab("counts")}
        >
          {text("tabStockCounts")}{pendingCounts > 0 ? ` (${pendingCounts})` : ""}
        </button>
        {canManageTicketMaterials && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tickets"}
            className={`order-section-tab${activeTab === "tickets" ? " active" : ""}`}
            onClick={() => setActiveTab("tickets")}
          >
            {text("massTicketMaterials")}{massTicketsCount > 0 ? ` (${massTicketsCount})` : ""}
          </button>
        )}
      </div>

      {activeTab === "balances" && (
        <InventoryBalances language={language} balances={overview.balances} locations={overview.locations} />
      )}

      {activeTab === "movements" && (
        <MovementList language={language} items={overview.items} movements={overview.movements} canViewCost={canViewFinancialCost} />
      )}

      {activeTab === "transfers" && (
        <TransferList
          language={language}
          transfers={overview.transfers}
          canManage={canManage}
          floorScope={user?.floorScope ?? "OFFICE"}
          onSuccess={invalidate}
        />
      )}

      {activeTab === "damage" && (
        <RequestList
          language={language}
          title={text("damageRequests")}
          requests={overview.damageRequests}
          path="/inventory/damage-requests"
          canDecide={canApprove}
          onSuccess={invalidate}
        />
      )}

      {activeTab === "counts" && (
        <RequestList
          language={language}
          title={text("stockCounts")}
          requests={overview.stockCounts}
          path="/inventory/stock-counts"
          canDecide={canApprove}
          onSuccess={invalidate}
          isCount
        />
      )}

      {activeTab === "tickets" && canManageTicketMaterials && (
        <section className="content-card inventory-section">
          <div className="card-heading">
            <div>
              <p className="page-eyebrow">{text("productionGroup")}</p>
              <h3>{text("massTicketMaterials")}</h3>
            </div>
            <Boxes size={20} aria-hidden="true" />
          </div>
          {ticketQuery.isPending ? (
            <p>{text("loading")}</p>
          ) : ticketQuery.error ? (
            <div className="inline-form-error" role="alert">{getErrorMessage(ticketQuery.error, text("loadFailed"))}</div>
          ) : ticketQuery.data?.data.length ? (
            <div className="inventory-ticket-list">
              {ticketQuery.data.data.map((ticket) => (
                <MassTicketCard
                  key={ticket.id}
                  language={language}
                  ticket={ticket}
                  items={overview.items}
                  locations={overview.locations}
                  onSuccess={invalidate}
                />
              ))}
            </div>
          ) : (
            <p className="dashboard-empty-inline">{text("noMassTickets")}</p>
          )}
        </section>
      )}

      <ActionDrawer
        open={drawerAction !== null}
        title={drawerTitle}
        closeLabel={text("closeDialog")}
        onClose={() => setDrawerAction(null)}
      >
        {drawerAction === "stockIn" && (
          <StockInForm
            language={language}
            items={overview.items}
            locations={overview.locations}
            suppliers={overview.suppliers ?? []}
            canViewCost={canViewFinancialCost}
            onSuccess={closeDrawerAndRefresh}
          />
        )}
        {drawerAction === "transfer" && (
          <FloorActionForm
            language={language}
            title={text("inventoryTransfers")}
            items={overview.items}
            locations={overview.locations}
            actionPath="/inventory/transfers"
            onSuccess={closeDrawerAndRefresh}
            fields={["item", "source", "destination", "quantity", "notes"]}
          />
        )}
        {drawerAction === "damage" && (
          <FloorActionForm
            language={language}
            title={text("reportDamage")}
            items={overview.items}
            locations={overview.locations}
            actionPath="/inventory/damage-requests"
            onSuccess={closeDrawerAndRefresh}
            fields={["item", "location", "quantity", "reason"]}
          />
        )}
        {drawerAction === "count" && (
          <FloorActionForm
            language={language}
            title={text("stockCount")}
            items={overview.items}
            locations={overview.locations}
            actionPath="/inventory/stock-counts"
            onSuccess={closeDrawerAndRefresh}
            fields={["item", "location", "countedQuantity"]}
          />
        )}
        {drawerAction === "createItem" && (
          <CreateItemForm language={language} canViewCost={canViewFinancialCost} onSuccess={closeDrawerAndRefresh} />
        )}
        {drawerAction === "createLocation" && (
          <CreateLocationForm language={language} onSuccess={closeDrawerAndRefresh} />
        )}
        {drawerAction === "createSupplier" && (
          <CreateSupplierForm language={language} onSuccess={closeDrawerAndRefresh} />
        )}
        {drawerAction === "importCsv" && (
          <OpeningStockImportForm language={language} onSuccess={closeDrawerAndRefresh} />
        )}
      </ActionDrawer>
    </div>
  );
}

function InventoryBalances({
  language,
  balances,
  locations = [],
}: {
  language: Language;
  balances: InventoryBalanceData[];
  locations?: InventoryLocationData[];
}) {
  const text = useInventoryText(language);
  const [search, setSearch] = useState("");
  const [selectedScope, setSelectedScope] = useState<string>("ALL");
  const term = search.trim().toLowerCase();
  const availableScopes = Array.from(
    new Set(
      [
        ...locations.map((loc) => loc.floorScope),
        ...balances.map((b) => b.location.floorScope),
      ].filter(Boolean),
    ),
  );
  const filteredBalances = balances.filter((balance) => {
    if (selectedScope !== "ALL" && balance.location.floorScope !== selectedScope) return false;
    if (!term) return true;
    return (
      balance.item.name.toLowerCase().includes(term) ||
      (balance.item.nameAm?.toLowerCase().includes(term) ?? false) ||
      (balance.item.sku?.toLowerCase().includes(term) ?? false) ||
      balance.location.name.toLowerCase().includes(term)
    );
  });
  const { page, setPage, totalPages, pagedItems: pagedBalances } = usePagination(
    filteredBalances,
    12,
    `${selectedScope}-${term}`,
  );

  const scopeLabel = (scope: string) =>
    scope === "PRINTING"
      ? text("largeFormat")
      : scope === "GARMENT"
        ? text("garment")
        : text("storeLocation");

  const statusFor = (balance: InventoryBalanceData) => {
    if (Number(balance.available) <= 0) {
      return <StatusBadge label={text("outOfStock")} tone="crimson" icon="danger" />;
    }
    if (balance.lowStock) {
      return <StatusBadge label={text("lowStock")} tone="amber" icon="warning" />;
    }
    return <StatusBadge label={text("stockOk")} tone="emerald" icon="done" />;
  };

  return (
    <section className="content-card inventory-section">
      <div className="card-heading">
        <div>
          <p className="page-eyebrow">{text("inventoryTitle")}</p>
          <h3>{text("stockBalances")}</h3>
        </div>
        <div className="inventory-row-actions">
          {balances.length > 0 && (
            <input
              type="search"
              aria-label={text("search")}
              placeholder={text("search")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          )}
          <Boxes size={20} aria-hidden="true" />
        </div>
      </div>
      {availableScopes.length > 1 && (
        <div className="sub-pill-tabs" role="tablist" aria-label={text("location")}>
          <button
            type="button"
            className={`sub-pill-tab${selectedScope === "ALL" ? " active" : ""}`}
            onClick={() => setSelectedScope("ALL")}
          >
            {text("allLocations")}
          </button>
          {availableScopes.map((scope) => (
            <button
              key={scope}
              type="button"
              className={`sub-pill-tab${selectedScope === scope ? " active" : ""}`}
              onClick={() => setSelectedScope(scope)}
            >
              {scopeLabel(scope)}
            </button>
          ))}
        </div>
      )}
      {filteredBalances.length ? (
        <>
          <div className="table-scroll desktop-table-wrap">
            <table className="data-table inventory-table">
              <thead>
                <tr>
                  <th>{text("material")}</th>
                  <th>{text("location")}</th>
                  <th>{text("stockOnHand")}</th>
                  <th>{text("reserved")}</th>
                  <th>{text("available")}</th>
                  <th>{text("status")}</th>
                </tr>
              </thead>
              <tbody>
                {pagedBalances.map((balance) => (
                  <tr key={balance.id}>
                    <td>
                      <strong>{language === "am" && balance.item.nameAm ? `${balance.item.nameAm} (${balance.item.name})` : balance.item.name}</strong>
                      {balance.item.sku && <small className="table-subline">{balance.item.sku}</small>}
                    </td>
                    <td>{balance.location.name}</td>
                    <td>{balance.onHand} {balance.item.unit}</td>
                    <td>{balance.reserved} {balance.item.unit}</td>
                    <td>{balance.available} {balance.item.unit}</td>
                    <td>{statusFor(balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mobile-summary-list">
            {pagedBalances.map((balance) => (
              <article className="mobile-summary-card" key={`mobile-${balance.id}`}>
                <div className="mobile-summary-top">
                  <div>
                    <strong>{language === "am" && balance.item.nameAm ? `${balance.item.nameAm} (${balance.item.name})` : balance.item.name}</strong>
                    <small className="table-subline">{balance.location.name}{balance.item.sku ? ` · ${balance.item.sku}` : ""}</small>
                  </div>
                  {statusFor(balance)}
                </div>
                <div className="mobile-summary-meta">
                  <span>{text("stockOnHand")}: {balance.onHand} {balance.item.unit}</span>
                  <span>{text("reserved")}: {balance.reserved} {balance.item.unit}</span>
                  <span>{text("available")}: {balance.available} {balance.item.unit}</span>
                </div>
              </article>
            ))}
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : (
        <p className="dashboard-empty-inline">{text("noInventoryBalances")}</p>
      )}
    </section>
  );
}

function CreateItemForm({ language, canViewCost, onSuccess }: { language: Language; canViewCost: boolean; onSuccess: () => Promise<void> }) {
  const text = useInventoryText(language);
  const [name, setName] = useState("");
  const [nameAm, setNameAm] = useState("");
  const [category, setCategory] = useState("");
  const [sku, setSku] = useState("");
  const [unit, setUnit] = useState("");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [standardCost, setStandardCost] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: () => apiClient.request("/inventory/items", {
      method: "POST",
      body: JSON.stringify({
        name,
        ...(nameAm.trim() ? { nameAm: nameAm.trim() } : {}),
        ...(category.trim() ? { category: category.trim() } : {}),
        sku: sku || undefined,
        unit,
        reorderLevel,
        ...(canViewCost && standardCost.trim() ? { standardCost: standardCost.trim() } : {}),
      }),
    }),
    onSuccess: async () => {
      setName("");
      setNameAm("");
      setCategory("");
      setSku("");
      setUnit("");
      setReorderLevel("0");
      setStandardCost("");
      setError("");
      await onSuccess();
    },
    onError: (reason) => setError(getErrorMessage(reason, text("saveFailed"))),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }
  return (
    <form className="content-card inventory-form" onSubmit={submit}>
      <h3>{text("addMaterial")}</h3>
      <label>{text("material")}<input required maxLength={160} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <div className="inventory-form-row">
        <label>{text("materialNameAm")}<input maxLength={160} value={nameAm} onChange={(event) => setNameAm(event.target.value)} /></label>
        <label>{text("materialCategory")}<input maxLength={80} value={category} onChange={(event) => setCategory(event.target.value)} /></label>
      </div>
      <label>{text("sku")}<input maxLength={64} value={sku} onChange={(event) => setSku(event.target.value)} /></label>
      <div className="inventory-form-row">
        <label>{text("unit")}<input required maxLength={24} value={unit} onChange={(event) => setUnit(event.target.value)} /></label>
        <label>{text("reorderLevel")}<input required inputMode="decimal" pattern="\\d+(\\.\\d{1,3})?" value={reorderLevel} onChange={(event) => setReorderLevel(event.target.value)} /></label>
      </div>
      {canViewCost && (
        <label>{text("standardCost")}<input inputMode="decimal" pattern="\\d+(\\.\\d{1,2})?" value={standardCost} onChange={(event) => setStandardCost(event.target.value)} /></label>
      )}
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={mutation.isPending}>{mutation.isPending ? text("saving") : text("save")}</button>
    </form>
  );
}

function CreateLocationForm({ language, onSuccess }: { language: Language; onSuccess: () => Promise<void> }) {
  const text = useInventoryText(language);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"STORE" | "FLOOR">("STORE");
  const [floorScope, setFloorScope] = useState<"OFFICE" | "PRINTING" | "GARMENT">("OFFICE");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: () => apiClient.request("/inventory/locations", {
      method: "POST",
      body: JSON.stringify({ name, kind, floorScope: kind === "STORE" ? "OFFICE" : floorScope }),
    }),
    onSuccess: async () => {
      setName("");
      setError("");
      await onSuccess();
    },
    onError: (reason) => setError(getErrorMessage(reason, text("saveFailed"))),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }
  return (
    <form className="content-card inventory-form" onSubmit={submit}>
      <h3>{text("createLocation")}</h3>
      <label>{text("locationName")}<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <div className="inventory-form-row">
        <label>{text("locationKind")}
          <select value={kind} onChange={(event) => {
            const nextKind = event.target.value as "STORE" | "FLOOR";
            setKind(nextKind);
            setFloorScope(nextKind === "STORE" ? "OFFICE" : "PRINTING");
          }}>
            <option value="STORE">{text("storeLocation")}</option>
            <option value="FLOOR">{text("floorLocation")}</option>
          </select>
        </label>
        {kind === "FLOOR" && (
          <label>{text("floor")}
            <select value={floorScope} onChange={(event) => setFloorScope(event.target.value as "PRINTING" | "GARMENT")}>
              <option value="PRINTING">{text("largeFormat")}</option>
              <option value="GARMENT">{text("garment")}</option>
            </select>
          </label>
        )}
      </div>
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={mutation.isPending}>{mutation.isPending ? text("saving") : text("save")}</button>
    </form>
  );
}

function CreateSupplierForm({ language, onSuccess }: { language: Language; onSuccess: () => Promise<void> }) {
  const text = useInventoryText(language);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [itemsNote, setItemsNote] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: () => apiClient.request("/inventory/suppliers", {
      method: "POST",
      body: JSON.stringify({
        name: name.trim(),
        phone: phone.trim() || undefined,
        itemsNote: itemsNote.trim() || undefined,
      }),
    }),
    onSuccess: async () => {
      setName("");
      setPhone("");
      setItemsNote("");
      setError("");
      await onSuccess();
    },
    onError: (reason) => setError(getErrorMessage(reason, text("saveFailed"))),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }
  return (
    <form className="content-card inventory-form" onSubmit={submit}>
      <h3>{text("addSupplier")}</h3>
      <label>{text("supplierName")}<input required maxLength={160} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label>{text("phone")}<input maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} /></label>
      <label>{text("supplierItemsNote")}<input maxLength={500} value={itemsNote} onChange={(event) => setItemsNote(event.target.value)} /></label>
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={mutation.isPending}>{mutation.isPending ? text("saving") : text("save")}</button>
    </form>
  );
}

function StockInForm({
  language,
  items,
  locations,
  suppliers,
  canViewCost,
  onSuccess,
}: {
  language: Language;
  items: InventoryItemData[];
  locations: InventoryLocationData[];
  suppliers: InventorySupplierData[];
  canViewCost: boolean;
  onSuccess: () => Promise<void>;
}) {
  const text = useInventoryText(language);
  const [itemId, setItemId] = useState(items[0]?.id ?? "");
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [supplierId, setSupplierId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setItemId((current) => current || items[0]?.id || "");
    setLocationId((current) => current || locations[0]?.id || "");
  }, [items, locations]);
  const mutation = useMutation({
    mutationFn: () => apiClient.request("/inventory/stock-in", {
      method: "POST",
      body: JSON.stringify({
        itemId,
        locationId,
        quantity,
        ...(supplierId ? { supplierId } : {}),
        ...(canViewCost && unitCost.trim() ? { unitCost: unitCost.trim() } : {}),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        notes: notes || undefined,
      }),
    }),
    onSuccess: async () => {
      setQuantity("");
      setSupplierId("");
      setUnitCost("");
      setReference("");
      setNotes("");
      setError("");
      await onSuccess();
    },
    onError: (reason) => setError(getErrorMessage(reason, text("saveFailed"))),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }
  return (
    <form className="content-card inventory-form" onSubmit={submit}>
      <h3>{text("stockIn")}</h3>
      <InventorySelect label={text("material")} value={itemId} options={items.map((item) => ({ id: item.id, name: language === "am" && item.nameAm ? `${item.nameAm} (${item.name})` : item.name }))} onChange={setItemId} />
      <InventorySelect label={text("location")} value={locationId} options={locations.map((location) => ({ id: location.id, name: location.name }))} onChange={setLocationId} />
      <label>
        {text("selectSupplierOptional")}
        <select value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
          <option value="">—</option>
          {suppliers.map((supplier) => (
            <option key={supplier.id} value={supplier.id}>{supplier.name}</option>
          ))}
        </select>
      </label>
      <div className="inventory-form-row">
        <label>{text("quantity")}<input required inputMode="decimal" pattern="\\d+(\\.\\d{1,3})?" min="0.001" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
        {canViewCost && (
          <label>{text("unitCostOptional")}<input inputMode="decimal" pattern="\\d+(\\.\\d{1,2})?" value={unitCost} onChange={(event) => setUnitCost(event.target.value)} /></label>
        )}
      </div>
      {canViewCost && Number(quantity) > 0 && Number(unitCost) > 0 && (
        <p className="form-note">
          {text("estimatedReceiptTotal")}: {(Number(quantity) * Number(unitCost)).toFixed(2)} ETB
        </p>
      )}
      <label>{text("referenceOptional")}<input maxLength={120} value={reference} onChange={(event) => setReference(event.target.value)} /></label>
      <label>{text("notes")}<input maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={mutation.isPending || !items.length || !locations.length}>
        <ArrowDownToLine size={16} /> {mutation.isPending ? text("saving") : text("receiveStock")}
      </button>
    </form>
  );
}

function InventorySelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ id: string; name: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label>{label}
      <select required value={value} onChange={(event) => onChange(event.target.value)}>
        {!options.length && <option value="">{label}</option>}
        {options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
      </select>
    </label>
  );
}

function RequestList({
  language,
  title,
  requests,
  path,
  canDecide,
  onSuccess,
  isCount = false,
}: {
  language: Language;
  title: string;
  requests: InventoryRequestData[];
  path: string;
  canDecide: boolean;
  onSuccess: () => Promise<void>;
  isCount?: boolean;
}) {
  const text = useInventoryText(language);
  const { user } = useSession();
  const [error, setError] = useState("");
  const [confirmApproveId, setConfirmApproveId] = useState<string | null>(null);
  const { page, setPage, totalPages, pagedItems: pagedRequests } = usePagination(requests, 10, path);
  const mutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: InventoryAction }) =>
      apiClient.request(`${path}/${encodeURIComponent(id)}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      }),
    onSuccess: async () => {
      setError("");
      setConfirmApproveId(null);
      showSuccessToast(text("toastStockSaved"));
      await onSuccess();
    },
    onError: (reason) => {
      setConfirmApproveId(null);
      setError(getErrorMessage(reason, text("saveFailed")));
    },
  });
  return (
    <section className="content-card inventory-section">
      <div className="card-heading"><h3>{title}</h3><ClipboardCheck size={19} aria-hidden="true" /></div>
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      {pagedRequests.length ? (
        <>
          <div className="inventory-request-list">
            {pagedRequests.map((item) => (
              <article className="inventory-request-row" key={item.id}>
                <div>
                  <strong>{item.item.name} · {isCount ? item.countedQuantity : item.quantity} {item.item.unit}</strong>
                  <span>{item.location.name} · {isCount ? `${text("expectedStock")}: ${item.expectedQuantity}` : item.reason}</span>
                  <small>{formatDateForUser(item.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</small>
                  {item.status !== "PENDING" && item.decisionNotes && <small>{item.decisionNotes}</small>}
                  {item.photoUrl && (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => void openProtectedFile(item.photoUrl!, item.photoOriginalName ?? undefined)}
                    >
                      {text("viewAttachment")}
                    </button>
                  )}
                </div>
                <StatusBadge
                  label={text(item.status === "PENDING" ? "pending" : item.status === "APPROVED" ? "approved" : "rejected")}
                  tone={item.status === "APPROVED" ? "emerald" : item.status === "REJECTED" ? "crimson" : "amber"}
                  icon={item.status === "APPROVED" ? "done" : item.status === "REJECTED" ? "danger" : "clock"}
                />
                {canDecide && item.status === "PENDING" && (
                  <div className="inventory-row-actions">
                    <button type="button" className="secondary-button" disabled={mutation.isPending} onClick={() => setConfirmApproveId(item.id)}>{text("approve")}</button>
                    <button type="button" className="secondary-button" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: item.id, decision: "reject" })}>{text("reject")}</button>
                  </div>
                )}
              </article>
            ))}
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : (
        <p className="dashboard-empty-inline">{text("noInventoryRequests")}</p>
      )}
      <ConfirmDialog
        open={confirmApproveId !== null}
        title={isCount ? text("approveCountTitle") : text("approveWriteOffTitle")}
        description={isCount ? text("approveCountDescription") : text("approveWriteOffDescription")}
        confirmLabel={text("approve")}
        cancelLabel={text("cancel")}
        tone={isCount ? "primary" : "danger"}
        busy={mutation.isPending}
        onCancel={() => setConfirmApproveId(null)}
        onConfirm={() => {
          if (confirmApproveId) {
            mutation.mutate({ id: confirmApproveId, decision: "approve" });
          }
        }}
      />
    </section>
  );
}

function TransferList({
  language,
  transfers,
  canManage,
  floorScope,
  onSuccess,
}: {
  language: Language;
  transfers: InventoryTransferData[];
  canManage: boolean;
  floorScope: string;
  onSuccess: () => Promise<void>;
}) {
  const text = useInventoryText(language);
  const [error, setError] = useState("");
  const { page, setPage, totalPages, pagedItems: pagedTransfers } = usePagination(transfers, 10);
  const mutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: InventoryTransferDecision }) =>
      apiClient.request(`/inventory/transfers/${encodeURIComponent(id)}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      }),
    onSuccess: async () => {
      setError("");
      showSuccessToast(text("toastStockSaved"));
      await onSuccess();
    },
    onError: (reason) => setError(getErrorMessage(reason, text("saveFailed"))),
  });
  return (
    <section className="content-card inventory-section">
      <div className="card-heading"><h3>{text("inventoryTransfers")}</h3><ArrowLeftRight size={19} aria-hidden="true" /></div>
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      {pagedTransfers.length ? (
        <>
          <div className="inventory-request-list">
            {pagedTransfers.map((transfer) => {
              const canReceive = transfer.status === "IN_TRANSIT" &&
                (canManage || transfer.toLocation.floorScope === floorScope);
              return (
                <article className="inventory-request-row" key={transfer.id}>
                  <div>
                    <strong>{transfer.item.name} · {transfer.quantity} {transfer.item.unit}</strong>
                    <span>{transfer.fromLocation.name} → {transfer.toLocation.name}</span>
                    {transfer.notes && <small>{transfer.notes}</small>}
                    {transfer.decisionNotes && <small>{transfer.decisionNotes}</small>}
                  </div>
                  <StatusBadge
                    label={text(transfer.status === "IN_TRANSIT" ? "inTransit" : transfer.status === "RECEIVED" ? "received" : "rejected")}
                    tone={transfer.status === "RECEIVED" ? "emerald" : transfer.status === "REJECTED" ? "crimson" : "amber"}
                    icon={transfer.status === "RECEIVED" ? "done" : transfer.status === "REJECTED" ? "danger" : "clock"}
                  />
                  {canReceive && (
                    <div className="inventory-row-actions">
                      <button type="button" className="secondary-button" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: transfer.id, decision: "receive" })}>{text("accept")}</button>
                      <button type="button" className="secondary-button" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: transfer.id, decision: "reject" })}>{text("reject")}</button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : (
        <p className="dashboard-empty-inline">{text("noInventoryTransfers")}</p>
      )}
    </section>
  );
}

function MovementList({
  language,
  items,
  movements,
  canViewCost,
}: {
  language: Language;
  items: InventoryItemData[];
  movements: InventoryOverviewData["movements"];
  canViewCost: boolean;
}) {
  const text = useInventoryText(language);
  const { user } = useSession();
  const [selectedItemId, setSelectedItemId] = useState("");
  const itemMovementsQuery = useQuery({
    queryKey: ["inventory", "item-movements", selectedItemId],
    queryFn: () => apiClient.request<{ data: InventoryOverviewData["movements"] }>(
      `/inventory/items/${encodeURIComponent(selectedItemId)}/movements`,
    ),
    enabled: Boolean(selectedItemId),
  });
  const visibleMovements = selectedItemId ? (itemMovementsQuery.data?.data ?? []) : movements;
  const { page, setPage, totalPages, pagedItems: pagedMovements } = usePagination(visibleMovements, 12, selectedItemId);
  return (
    <section className="content-card inventory-section">
      <div className="card-heading">
        <h3>{text("movementHistory")}</h3>
        <div className="inventory-row-actions">
          <select
            aria-label={text("material")}
            value={selectedItemId}
            onChange={(event) => setSelectedItemId(event.target.value)}
          >
            <option value="">{text("allMaterials")}</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {language === "am" && item.nameAm ? `${item.nameAm} (${item.name})` : item.name}
              </option>
            ))}
          </select>
          <ArrowDownToLine size={19} aria-hidden="true" />
        </div>
      </div>
      {selectedItemId && itemMovementsQuery.isPending ? (
        <p>{text("loading")}</p>
      ) : pagedMovements.length ? (
        <>
          <div className="table-scroll">
            <table className="data-table inventory-table">
              <thead>
                <tr>
                  <th>{text("date")}</th>
                  <th>{text("material")}</th>
                  <th>{text("location")}</th>
                  <th>{text("movement")}</th>
                  <th>{text("quantity")}</th>
                  {canViewCost && <th>{text("unitCostOptional")}</th>}
                  <th>{text("recordedBy")}</th>
                </tr>
              </thead>
              <tbody>
                {pagedMovements.map((movement) => (
                  <tr key={movement.id}>
                    <td>{formatDateForUser(movement.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</td>
                    <td>{language === "am" && movement.item.nameAm ? `${movement.item.nameAm} (${movement.item.name})` : movement.item.name}</td>
                    <td>{movement.location.name}</td>
                    <td>
                      {movement.type.replace(/_/g, " ")}
                      {movement.supplier && <small className="table-subline">{movement.supplier.name}</small>}
                      {movement.reference && <small className="table-subline">{movement.reference}</small>}
                    </td>
                    <td>{movement.quantity} {movement.item.unit}</td>
                    {canViewCost && <td>{movement.unitCost ?? "—"}</td>}
                    <td>{movement.actor.fullName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : (
        <p className="dashboard-empty-inline">{text("noInventoryMovements")}</p>
      )}
    </section>
  );
}

function MassTicketCard({
  language,
  ticket,
  items,
  locations,
  onSuccess,
}: {
  language: Language;
  ticket: MassTicketData;
  items: InventoryItemData[];
  locations: InventoryLocationData[];
  onSuccess: () => Promise<void>;
}) {
  const text = useInventoryText(language);
  const [requirements, setRequirements] = useState<Array<{ itemId: string; quantity: string }>>([]);
  const [allocations, setAllocations] = useState<Record<string, { locationId: string; quantity: string }>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const refresh = async (message: string) => {
    setError("");
    setNotice(message);
    showSuccessToast(message);
    await onSuccess();
  };
  useEffect(() => {
    setRequirements(ticket.requirements.map((requirement) => ({
      itemId: requirement.item.id,
      quantity: requirement.quantity,
    })));
    setAllocations(Object.fromEntries(ticket.requirements.map((requirement) => {
      const activeReservation = requirement.reservations.find((reservation) => reservation.status === "RESERVED");
      return [requirement.id, {
        locationId: activeReservation?.locationId ?? locations[0]?.id ?? "",
        quantity: requirement.quantity,
      }];
    })));
  }, [ticket.id, ticket.requirements, locations]);

  const saveRequirements = useMutation({
    mutationFn: () => apiClient.request(`/inventory/tickets/${encodeURIComponent(ticket.id)}/requirements`, {
      method: "PUT",
      body: JSON.stringify({ requirements }),
    }),
    onSuccess: async () => {
      await refresh(text("requirementsSaved"));
    },
    onError: (reason) => setError(getErrorMessage(reason, text("saveFailed"))),
  });
  const reserve = useMutation({
    mutationFn: () => apiClient.request(`/inventory/tickets/${encodeURIComponent(ticket.id)}/reservations`, {
      method: "POST",
      body: JSON.stringify({
        allocations: ticket.requirements.map((requirement) => ({
          requirementId: requirement.id,
          locationId: allocations[requirement.id]?.locationId,
          quantity: allocations[requirement.id]?.quantity ?? requirement.quantity,
        })),
      }),
    }),
    onSuccess: async () => {
      await refresh(text("materialsReserved"));
    },
    onError: (reason) => setError(getErrorMessage(reason, text("saveFailed"))),
  });
  const issue = useMutation({
    mutationFn: () => apiClient.request(`/inventory/tickets/${encodeURIComponent(ticket.id)}/issue`, { method: "POST" }),
    onSuccess: async () => {
      await refresh(text("materialsIssued"));
    },
    onError: (reason) => setError(getErrorMessage(reason, text("saveFailed"))),
  });
  const release = useMutation({
    mutationFn: () => apiClient.request(`/inventory/tickets/${encodeURIComponent(ticket.id)}/release`, { method: "POST" }),
    onSuccess: async () => {
      await refresh(text("reservationsReleased"));
    },
    onError: (reason) => setError(getErrorMessage(reason, text("saveFailed"))),
  });
  const isPending = saveRequirements.isPending || reserve.isPending || issue.isPending || release.isPending;
  const canEditRequirements = ticket.status === "WAITING_MATERIALS" &&
    ticket.requirements.every((requirement) => requirement.reservations.length === 0);
  const canChooseReservationLocation = ticket.status === "WAITING_MATERIALS" &&
    ticket.requirements.every((requirement) =>
      requirement.reservations.every((reservation) => reservation.status === "RELEASED"),
    );
  const hasReservedMaterials = ticket.requirements.some((requirement) =>
    requirement.reservations.some((reservation) => reservation.status === "RESERVED"),
  );
  const allIssued = ticket.requirements.length > 0 && ticket.requirements.every((requirement) =>
    requirement.reservations.some((reservation) => reservation.status === "ISSUED"),
  );

  return (
    <article className="inventory-ticket-card">
      <div className="inventory-ticket-heading">
        <div>
          <strong>{ticket.orderNumber} · {ticket.line.description}</strong>
          <span>{ticket.floorScope} · {ticket.targetQuantity} {ticket.line.unit} · {ticket.status.replace(/_/g, " ")}</span>
        </div>
      </div>
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      {notice && <p className="inventory-success" role="status">{notice}</p>}

      {canEditRequirements && (
        <form className="inventory-requirements-form" onSubmit={(event) => {
          event.preventDefault();
          saveRequirements.mutate();
        }}>
          <strong>{text("billOfMaterials")}</strong>
          {requirements.map((requirement, index) => (
            <div className="inventory-requirement-row" key={`requirement-${index}`}>
              <InventorySelect
                label={text("material")}
                value={requirement.itemId}
                options={items.map((item) => ({ id: item.id, name: item.name }))}
                onChange={(itemId) => setRequirements((current) => current.map((entry, row) =>
                  row === index ? { ...entry, itemId } : entry,
                ))}
              />
              <label>{text("requiredQuantity")}<input required inputMode="decimal" pattern="\\d+(\\.\\d{1,3})?" min="0.001" value={requirement.quantity} onChange={(event) => setRequirements((current) => current.map((entry, row) =>
                row === index ? { ...entry, quantity: event.target.value } : entry,
              ))} /></label>
              <button type="button" className="secondary-button" aria-label={text("remove")} onClick={() => setRequirements((current) => current.filter((_, row) => row !== index))}>{text("remove")}</button>
            </div>
          ))}
          <div className="inventory-form-actions">
            <button type="button" className="secondary-button" onClick={() => setRequirements((current) => [...current, { itemId: items[0]?.id ?? "", quantity: "" }])} disabled={!items.length}>{text("addMaterial")}</button>
            <button className="primary-button" type="submit" disabled={isPending || !requirements.length || requirements.some((item) => !item.itemId || !item.quantity)}>{text("saveRequirements")}</button>
          </div>
        </form>
      )}

      {ticket.requirements.length > 0 && (
        <div className="inventory-requirements-list">
          {ticket.requirements.map((requirement) => (
            <div className="inventory-requirement-row" key={requirement.id}>
              <strong>{requirement.item.name}</strong>
              <span>{requirement.quantity} {requirement.item.unit}</span>
              {requirement.reservations.map((reservation) => (
                <small key={reservation.id}>{reservation.quantity} · {reservation.status.replace(/_/g, " ")}</small>
              ))}
              {canChooseReservationLocation && (
                <InventorySelect
                  label={text("sourceLocation")}
                  value={allocations[requirement.id]?.locationId ?? locations[0]?.id ?? ""}
                  options={locations.map((location) => ({ id: location.id, name: location.name }))}
                  onChange={(locationId) => setAllocations((current) => ({
                    ...current,
                    [requirement.id]: { locationId, quantity: requirement.quantity },
                  }))}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {ticket.status === "WAITING_MATERIALS" && ticket.requirements.length > 0 && (
        <button
          type="button"
          className="primary-button"
          disabled={isPending || locations.length === 0}
          onClick={() => reserve.mutate()}
        >
          {text("reserveMaterials")}
        </button>
      )}
      {ticket.status !== "WAITING_MATERIALS" && hasReservedMaterials && !allIssued && (
        <div className="inventory-form-actions">
          <button type="button" className="primary-button" disabled={isPending} onClick={() => issue.mutate()}>{text("issueMaterials")}</button>
          <button type="button" className="secondary-button" disabled={isPending} onClick={() => release.mutate()}>{text("releaseReservations")}</button>
        </div>
      )}
      {allIssued && <span className="inventory-success">{text("materialsIssued")}</span>}
      {ticket.usageSummary && ticket.usageSummary.length > 0 && (
        <div className="inventory-requirements-list">
          <strong>{text("materialUsageTitle")}</strong>
          {ticket.usageSummary.map((usage) => (
            <div className="inventory-requirement-row" key={usage.itemId}>
              <strong>{usage.itemName}</strong>
              <span>{text("plannedQty")}: {usage.plannedQuantity} {usage.unit}</span>
              <span>{text("actualUsedQty")}: {usage.actualUsedQuantity} {usage.unit}</span>
              <span>{text("returnedQty")}: {usage.returnedQuantity} {usage.unit}</span>
              <small>{text("varianceQty")}: {usage.varianceQuantity} {usage.unit}</small>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function FloorInventoryPage({ language }: { language: Language }) {
  const text = useInventoryText(language);
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [drawerAction, setDrawerAction] = useState<null | "transfer" | "damage" | "count">(null);
  const inventoryQuery = useQuery({
    queryKey: ["inventory", "floor"],
    queryFn: () => apiClient.request<{ data: FloorInventoryData }>("/inventory/floor-balances"),
  });
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["inventory"] });
  };
  const closeDrawerAndRefresh = async () => {
    setDrawerAction(null);
    showSuccessToast(text("toastStockSaved"));
    await invalidate();
  };
  const data = inventoryQuery.data?.data;
  if (inventoryQuery.isPending) {
    return <section className="content-card state-message" role="status">{text("loading")}</section>;
  }
  if (inventoryQuery.error || !data) {
    return (
      <section className="content-card state-message state-error" role="alert">
        <p>{getErrorMessage(inventoryQuery.error, text("loadFailed"))}</p>
        <button className="secondary-button" type="button" onClick={() => void inventoryQuery.refetch()}>{text("retry")}</button>
      </section>
    );
  }
  return (
    <div className="page-stack inventory-page">
      <PageHeader
        eyebrow={text("productionGroup")}
        title={text("inventoryTitle")}
        subtitle={text("floorInventoryDescription")}
        secondaryActions={
          <div className="inventory-row-actions">
            <button type="button" className="secondary-button" onClick={() => setDrawerAction("damage")}>
              {text("reportDamage")}
            </button>
            <button type="button" className="secondary-button" onClick={() => setDrawerAction("count")}>
              {text("stockCount")}
            </button>
          </div>
        }
        primaryAction={
          <button type="button" className="primary-button" onClick={() => setDrawerAction("transfer")}>
            <ArrowLeftRight size={16} aria-hidden="true" /> {text("inventoryTransfers")}
          </button>
        }
      />

      <div className="order-section-tabs" role="navigation" aria-label={text("productionGroup")}>
        <Link className="order-section-tab" to="/floor-tickets">{text("tabFloorQueue")}</Link>
        <span className="order-section-tab active">{text("tabFloorStock")}</span>
      </div>

      <InventoryBalances language={language} balances={data.balances} locations={data.locations} />
      <TransferList
        language={language}
        transfers={data.incomingTransfers}
        canManage={false}
        floorScope={user?.floorScope ?? "OFFICE"}
        onSuccess={invalidate}
      />

      <ActionDrawer
        open={drawerAction !== null}
        title={
          drawerAction === "transfer"
            ? text("inventoryTransfers")
            : drawerAction === "damage"
              ? text("reportDamage")
              : drawerAction === "count"
                ? text("stockCount")
                : ""
        }
        closeLabel={text("closeDialog")}
        onClose={() => setDrawerAction(null)}
      >
        {drawerAction === "transfer" && (
          <FloorActionForm
            language={language}
            title={text("inventoryTransfers")}
            items={data.items}
            locations={data.locations}
            actionPath="/inventory/transfers"
            onSuccess={closeDrawerAndRefresh}
            fields={["item", "source", "destination", "quantity", "notes"]}
          />
        )}
        {drawerAction === "damage" && (
          <FloorActionForm
            language={language}
            title={text("reportDamage")}
            items={data.items}
            locations={data.locations}
            actionPath="/inventory/damage-requests"
            onSuccess={closeDrawerAndRefresh}
            fields={["item", "location", "quantity", "reason"]}
          />
        )}
        {drawerAction === "count" && (
          <FloorActionForm
            language={language}
            title={text("stockCount")}
            items={data.items}
            locations={data.locations}
            actionPath="/inventory/stock-counts"
            onSuccess={closeDrawerAndRefresh}
            fields={["item", "location", "countedQuantity"]}
          />
        )}
      </ActionDrawer>
    </div>
  );
}

function FloorActionForm({
  language,
  title,
  items,
  locations,
  actionPath,
  fields,
  onSuccess,
}: {
  language: Language;
  title: string;
  items: InventoryItemData[];
  locations: InventoryLocationData[];
  actionPath: string;
  fields: Array<"item" | "source" | "destination" | "location" | "quantity" | "reason" | "countedQuantity" | "notes">;
  onSuccess: () => Promise<void>;
}) {
  const text = useInventoryText(language);
  const [itemId, setItemId] = useState(items[0]?.id ?? "");
  const [sourceId, setSourceId] = useState(locations[0]?.id ?? "");
  const [destinationId, setDestinationId] = useState(locations[1]?.id ?? "");
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setItemId((current) => current || items[0]?.id || "");
    setSourceId((current) => current || locations[0]?.id || "");
    setDestinationId((current) => current || locations[1]?.id || "");
    setLocationId((current) => current || locations[0]?.id || "");
  }, [items, locations]);
  const isTransfer = actionPath.endsWith("/transfers");
  const isDamage = actionPath.endsWith("/damage-requests");
  const sameLocationTransfer = isTransfer && Boolean(sourceId && destinationId && sourceId === destinationId);
  const mutation = useMutation({
    mutationFn: async () => {
      const created = await apiClient.request<{ data: { id: string } }>(actionPath, {
        method: "POST",
        body: JSON.stringify(isTransfer
          ? { itemId, fromLocationId: sourceId, toLocationId: destinationId, quantity, notes: notes || undefined }
          : isDamage
            ? { itemId, locationId, quantity, reason }
            : { itemId, locationId, countedQuantity: quantity }),
      });
      if (isDamage && photoFile && created.data?.id) {
        await uploadBinaryFile(`/inventory/damage-requests/${encodeURIComponent(created.data.id)}/photo`, photoFile);
      }
      return created;
    },
    onSuccess: async () => {
      setQuantity("");
      setReason("");
      setNotes("");
      setPhotoFile(null);
      setError("");
      await onSuccess();
    },
    onError: (failure) => setError(getErrorMessage(failure, text("saveFailed"))),
  });
  const labelKey = isTransfer ? "sendTransfer" : isDamage ? "reportDamage" : "submitCount";
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }
  return (
    <form className="content-card inventory-form" onSubmit={submit}>
      <h3>{title}</h3>
      {fields.includes("item") && <InventorySelect label={text("material")} value={itemId} options={items.map((item) => ({ id: item.id, name: item.name }))} onChange={setItemId} />}
      {fields.includes("source") && <InventorySelect label={text("sourceLocation")} value={sourceId} options={locations.map((location) => ({ id: location.id, name: location.name }))} onChange={setSourceId} />}
      {fields.includes("destination") && <InventorySelect label={text("destinationLocation")} value={destinationId} options={locations.map((location) => ({ id: location.id, name: location.name }))} onChange={setDestinationId} />}
      {fields.includes("location") && <InventorySelect label={text("location")} value={locationId} options={locations.map((location) => ({ id: location.id, name: location.name }))} onChange={setLocationId} />}
      {fields.includes("quantity") && <label>{text("quantity")}<input required inputMode="decimal" pattern="\\d+(\\.\\d{1,3})?" min="0.001" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>}
      {fields.includes("countedQuantity") && <label>{text("countedQuantity")}<input required inputMode="decimal" pattern="\\d+(\\.\\d{1,3})?" min="0" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>}
      {fields.includes("reason") && <label>{text("damageReason")}<textarea required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
      {isDamage && (
        <label>
          {text("attachPhotoOptional")}
          <input
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            onChange={(event) => setPhotoFile(event.target.files?.[0] ?? null)}
          />
        </label>
      )}
      {fields.includes("notes") && <label>{text("notes")}<input maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>}
      {sameLocationTransfer && <p className="inline-form-error" role="alert">{text("sameLocationTransferError")}</p>}
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={mutation.isPending || sameLocationTransfer || !items.length || !locations.length || (isTransfer && locations.length < 2)}>
        {mutation.isPending ? text("saving") : text(labelKey)}
      </button>
    </form>
  );
}

function OpeningStockImportForm({
  language,
  onSuccess,
}: {
  language: Language;
  onSuccess: () => Promise<void>;
}) {
  const text = useInventoryText(language);
  const [csvText, setCsvText] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: () => {
      const lines = csvText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      const dataLines = lines.length && /^(name|item)\s*,/i.test(lines[0]) ? lines.slice(1) : lines;
      const rows = dataLines.map((line) => {
        const [name = "", sku = "", unit = "", reorderLevel = "", locationName = "", quantity = ""] = line
          .split(",")
          .map((cell) => cell.trim());
        return {
          name,
          ...(sku ? { sku } : {}),
          unit,
          ...(reorderLevel ? { reorderLevel } : {}),
          locationName,
          quantity,
        };
      });
      return apiClient.request<{ data: { importedCount: number } }>("/inventory/import", {
        method: "POST",
        body: JSON.stringify({ rows }),
      });
    },
    onSuccess: async (result) => {
      setCsvText("");
      setError("");
      setNotice(`${text("importSuccess")}: ${result.data.importedCount}`);
      await onSuccess();
    },
    onError: (failure) => setError(getErrorMessage(failure, text("saveFailed"))),
  });

  return (
    <form
      className="content-card inventory-form"
      onSubmit={(event) => {
        event.preventDefault();
        setNotice("");
        mutation.mutate();
      }}
    >
      <h3>{text("bulkImportCsv")}</h3>
      <small>{text("importRowsHelpInventory")}</small>
      <label>
        <span>CSV</span>
        <textarea
          required
          rows={4}
          placeholder="Banner Vinyl,BNV-440,SQM,50,Main Warehouse,250.000"
          value={csvText}
          onChange={(event) => setCsvText(event.target.value)}
        />
      </label>
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      {notice && <p className="inventory-success" role="status">{notice}</p>}
      <button className="primary-button" type="submit" disabled={mutation.isPending || !csvText.trim()}>
        {mutation.isPending ? text("saving") : text("importAction")}
      </button>
    </form>
  );
}

export function InventoryManagementPage({ language }: { language: Language }) {
  return <InventoryPage language={language} />;
}

export function FloorInventoryPageRoute({ language }: { language: Language }) {
  return <FloorInventoryPage language={language} />;
}
