import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, ClipboardList, Download, PackageCheck, Printer, Upload } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { BlockerNotice } from "../../components/ui/BlockerNotice";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language, type TranslationKey } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";

type TicketStatus =
  | "WAITING_MATERIALS"
  | "QUEUED"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "PAUSED"
  | "COMPLETED";
type TicketFloor = "PRINTING" | "GARMENT";
type SizeKey = "S" | "M" | "L" | "XL" | "2XL" | "3XL";

interface ProductionOutput {
  id: string;
  goodQuantity: string;
  scrapQuantity: string;
  garmentSizes: Record<SizeKey, number> | null;
  notes: string | null;
  createdAt: string;
  reportedBy: { id: string; fullName: string };
}

interface ProductionTicket {
  id: string;
  orderId: string;
  orderNumber: string;
  clientName?: string;
  deliveryDeadline?: string | null;
  approvedProof?: {
    id: string;
    version: number;
    originalName: string;
    mimeType: string;
    downloadUrl: string;
    thumbnailUrl?: string;
  } | null;
  kind: "SAMPLE" | "MASS";
  status: TicketStatus;
  floorScope: TicketFloor;
  revision: number;
  targetQuantity: string;
  assignedTo: { id: string; fullName: string } | null;
  pauseReason: string | null;
  startedAt: string | null;
  pausedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  line: {
    id: string;
    description: string;
    itemType: "PRINT" | "GARMENT";
    quantity: string;
    unit: string;
    specification: unknown;
  };
  outputs: ProductionOutput[];
  samplePhotos: Array<{
    id: string;
    version: number;
    originalName: string;
    mimeType: string;
    createdAt: string;
    downloadUrl: string;
  }>;
  materialUsage?: Array<{
    itemId: string;
    itemName: string;
    unit: string;
    plannedQuantity: string;
    issuedQuantity: string;
    extraIssuedQuantity: string;
    returnedQuantity: string;
    actualUsedQuantity: string;
    varianceQuantity: string;
  }>;
  floorLocations?: Array<{
    id: string;
    name: string;
    kind: string;
    floorScope: string;
  }>;
  activeItems?: Array<{
    id: string;
    name: string;
    unit: string;
  }>;
}

interface Worker {
  id: string;
  fullName: string;
  role: string;
}

const garmentSizeKeys: SizeKey[] = ["S", "M", "L", "XL", "2XL", "3XL"];
const ticketStatusKeys: Record<TicketStatus, TranslationKey> = {
  WAITING_MATERIALS: "ticketStatusWaitingMaterials",
  QUEUED: "ticketStatusQueued",
  ASSIGNED: "ticketStatusAssigned",
  IN_PROGRESS: "ticketStatusInProgress",
  PAUSED: "ticketStatusPaused",
  COMPLETED: "ticketStatusCompleted",
};

function useProductionTicket(id: string | undefined) {
  return useQuery({
    queryKey: ["production-ticket", id],
    queryFn: () => apiClient.request<{ data: ProductionTicket }>(
      `/production/tickets/${encodeURIComponent(id!)}`,
    ),
    enabled: Boolean(id),
    refetchInterval: 30_000,
  });
}

function getProductionErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : fallback;
}

export function FloorTicketsPage({ language }: { language: Language }) {
  const { user } = useSession();
  const text = (key: TranslationKey) => translate(language, key);
  const [statusFilter, setStatusFilter] = useState<string>("ACTIVE");
  const canViewFloorInventory = user?.permissions.includes("floor-inventory:read") ?? false;
  const query = useQuery({
    queryKey: ["production-tickets"],
    queryFn: () => apiClient.request<{ data: ProductionTicket[] }>("/production/tickets"),
    refetchInterval: 30_000,
  });

  if (query.isPending) return <p className="state-message">{text("loading")}</p>;
  if (query.error) {
    return (
      <div className="state-message state-error" role="alert">
        <p>{getProductionErrorMessage(query.error, text("loadFailed"))}</p>
        <button className="secondary-button" type="button" onClick={() => void query.refetch()}>
          {text("retry")}
        </button>
      </div>
    );
  }

  const allTickets = query.data?.data ?? [];
  const tickets = allTickets.filter((ticket) => {
    if (statusFilter === "ACTIVE") return ticket.status !== "COMPLETED";
    if (statusFilter === "ALL") return true;
    return ticket.status === statusFilter;
  });

  return (
    <div className="page-stack production-page">
      <PageHeader
        eyebrow={text("productionGroup")}
        title={text("floorTickets")}
        subtitle={text("productionTicketsDescription")}
      />

      {canViewFloorInventory && (
        <div className="order-section-tabs" role="navigation" aria-label={text("productionGroup")}>
          <span className="order-section-tab active">{text("tabFloorQueue")}</span>
          <Link className="order-section-tab" to="/floor-inventory">{text("tabFloorStock")}</Link>
        </div>
      )}

      {allTickets.length > 0 && (
        <div className="sub-pill-tabs" role="tablist" aria-label={text("floorTickets")}>
          {([
            ["ACTIVE", text("activeOrders")],
            ["IN_PROGRESS", text("ticketStatusInProgress")],
            ["PAUSED", text("ticketStatusPaused")],
            ["COMPLETED", text("ticketStatusCompleted")],
            ["ALL", text("allStatuses")],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`sub-pill-tab${statusFilter === key ? " active" : ""}`}
              onClick={() => setStatusFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {tickets.length ? (
        <div className="production-ticket-list">
          {tickets.map((ticket) => {
            const goodTotal = ticket.outputs.reduce((sum, entry) => sum + Number(entry.goodQuantity), 0);
            return (
              <Link
                className="production-ticket-card content-card"
                to={`/floor-tickets/${encodeURIComponent(ticket.id)}`}
                key={ticket.id}
              >
                <span className="production-ticket-icon">
                  {ticket.floorScope === "PRINTING" ? <Printer size={19} /> : <PackageCheck size={19} />}
                </span>
                <span className="production-ticket-copy">
                  <strong>{ticket.orderNumber} · {ticket.line.description}</strong>
                  <small>
                    {text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")} · {goodTotal} / {ticket.targetQuantity} {ticket.line.unit}
                  </small>
                  <small>{text("assignedWorker")}: {ticket.assignedTo?.fullName ?? text("unassigned")}</small>
                  {ticket.pauseReason && <small className="danger-text">{ticket.pauseReason}</small>}
                </span>
                <StatusBadge label={text(ticketStatusKeys[ticket.status])} />
                <span className="secondary-button">
                  {text("openActionLabel")} <ArrowUpRight size={15} />
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <section className="content-card state-message">{text("noProductionTickets")}</section>
      )}
    </div>
  );
}

export function ProductionTicketPage({ language }: { language: Language }) {
  const { ticketId } = useParams();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const text = (key: TranslationKey) => translate(language, key);
  const [pauseReason, setPauseReason] = useState("");
  const [pauseFormOpen, setPauseFormOpen] = useState(false);
  const [assigneeId, setAssigneeId] = useState<string | undefined>();
  const [goodQuantity, setGoodQuantity] = useState("0");
  const [scrapQuantity, setScrapQuantity] = useState("0");
  const [garmentSizes, setGarmentSizes] = useState<Record<SizeKey, string>>({
    S: "0", M: "0", L: "0", XL: "0", "2XL": "0", "3XL": "0",
  });
  const [samplePhoto, setSamplePhoto] = useState<File | null>(null);
  const [adjItemId, setAdjItemId] = useState("");
  const [adjLocationId, setAdjLocationId] = useState("");
  const [adjType, setAdjType] = useState<"EXTRA_ISSUE" | "RETURN">("EXTRA_ISSUE");
  const [adjQuantity, setAdjQuantity] = useState("");
  const [adjNotes, setAdjNotes] = useState("");
  const [adjNotice, setAdjNotice] = useState("");
  const query = useProductionTicket(ticketId);
  const ticket = query.data?.data;
  const isManager = user?.role === "FIRST_MANAGER" || user?.role === "SECOND_MANAGER";
  const isFloorLead = user?.role === "PRINT_LEAD" || user?.role === "GARMENT_LEAD";
  const canAssign = isManager || isFloorLead;
  const workersQuery = useQuery({
    queryKey: ["production-assignees", ticket?.floorScope],
    queryFn: () => apiClient.request<{ data: Worker[] }>(
      `/production/assignees?floorScope=${ticket?.floorScope}`,
    ),
    enabled: Boolean(ticket && canAssign),
  });

  async function refreshTicket() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["production-ticket", ticketId] }),
      queryClient.invalidateQueries({ queryKey: ["production-tickets"] }),
      queryClient.invalidateQueries({ queryKey: ["order"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  }

  const assignmentMutation = useMutation({
    mutationFn: () => apiClient.request<{ data: ProductionTicket }>(
      `/production/tickets/${encodeURIComponent(ticketId!)}/assignment`,
      {
        method: "POST",
        body: JSON.stringify({
          assignedToId: assigneeId === undefined
            ? ticket?.assignedTo?.id ?? null
            : assigneeId || null,
        }),
      },
    ),
    onSuccess: refreshTicket,
  });
  const actionMutation = useMutation({
    mutationFn: (action: "start" | "pause" | "resume" | "complete") => apiClient.request(
      `/production/tickets/${encodeURIComponent(ticketId!)}/actions`,
      {
        method: "POST",
        body: JSON.stringify(action === "pause" ? { action, reason: pauseReason } : { action }),
      },
    ),
    onSuccess: async () => {
      setPauseReason("");
      setPauseFormOpen(false);
      await refreshTicket();
    },
  });
  const outputMutation = useMutation({
    mutationFn: () => apiClient.request(
      `/production/tickets/${encodeURIComponent(ticketId!)}/outputs`,
      {
        method: "POST",
        body: JSON.stringify({
          goodQuantity,
          scrapQuantity,
          ...(ticket?.line.itemType === "GARMENT"
            ? { garmentSizes: Object.fromEntries(garmentSizeKeys.map((size) => [size, Number(garmentSizes[size])])) }
            : {}),
        }),
      },
    ),
    onSuccess: async () => {
      setGoodQuantity("0");
      setScrapQuantity("0");
      setGarmentSizes({ S: "0", M: "0", L: "0", XL: "0", "2XL": "0", "3XL": "0" });
      await refreshTicket();
    },
  });
  const photoMutation = useMutation({
    mutationFn: async () => {
      if (!samplePhoto) throw new Error(text("samplePhotoRequired"));
      const mimeType = samplePhoto.type || (
        samplePhoto.name.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg"
      );
      return apiClient.request(
        `/production/tickets/${encodeURIComponent(ticketId!)}/sample-photos`,
        {
          method: "POST",
          headers: {
            "Content-Type": mimeType,
            "X-File-Name": encodeURIComponent(samplePhoto.name),
          },
          body: samplePhoto,
        },
      );
    },
    onSuccess: async () => {
      setSamplePhoto(null);
      await refreshTicket();
    },
  });
  const usageMutation = useMutation({
    mutationFn: () => apiClient.request(
      `/inventory/tickets/${encodeURIComponent(ticketId!)}/usage-adjustment`,
      {
        method: "POST",
        body: JSON.stringify({
          itemId: adjItemId || ticket?.activeItems?.[0]?.id || "",
          locationId: adjLocationId || ticket?.floorLocations?.[0]?.id || "",
          type: adjType,
          quantity: adjQuantity,
          notes: adjNotes.trim() || undefined,
        }),
      },
    ),
    onSuccess: async () => {
      setAdjQuantity("");
      setAdjNotes("");
      setAdjNotice(text("usageAdjusted"));
      await queryClient.invalidateQueries({ queryKey: ["inventory"] });
      await refreshTicket();
    },
  });

  if (query.isPending) return <p className="state-message">{text("loading")}</p>;
  if (query.error || !ticket) {
    return (
      <div className="state-message state-error" role="alert">
        <p>{getProductionErrorMessage(query.error, text("loadFailed"))}</p>
        <Link className="secondary-button" to="/floor-tickets">{text("floorTickets")}</Link>
      </div>
    );
  }

  const mutationError = assignmentMutation.error ?? actionMutation.error ?? outputMutation.error ?? photoMutation.error ?? usageMutation.error;
  const outputTotal = ticket.outputs.reduce(
    (total, output) => total + Number(output.goodQuantity) + Number(output.scrapQuantity),
    0,
  );
  const targetNum = Number(ticket.targetQuantity);
  const remainingQty = Math.max(0, Number((targetNum - outputTotal).toFixed(3)));
  const hasSamplePhoto = ticket.kind !== "SAMPLE" || ticket.samplePhotos.length > 0;
  const hasMatchedOutput = Math.abs(targetNum - outputTotal) < 0.0001;
  const canComplete = hasSamplePhoto && hasMatchedOutput;
  const ticketActionError = mutationError
    ? getProductionErrorMessage(mutationError, text("apiUnavailable"))
    : null;

  function updateGarmentSize(size: SizeKey, value: string) {
    setGarmentSizes((values) => {
      const next = { ...values, [size]: value };
      const sum = garmentSizeKeys.reduce((total, key) => total + Math.max(0, Number(next[key] || 0)), 0);
      setGoodQuantity(String(sum));
      return next;
    });
  }

  function submitOutput(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    outputMutation.mutate();
  }

  return (
    <div className="page-stack production-page">
      <PageHeader
        backTo="/floor-tickets"
        backLabel={text("floorTickets")}
        eyebrow={text("ticketDetails")}
        title={`${ticket.orderNumber} · ${ticket.line.description}`}
        subtitle={`${text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")} · ${text("ticketTarget")}: ${ticket.targetQuantity} ${ticket.line.unit}`}
        secondaryActions={<StatusBadge label={text(ticketStatusKeys[ticket.status])} />}
      />

      {ticket.status === "WAITING_MATERIALS" && (
        <BlockerNotice
          reason={text("waitingMaterialsNotice")}
          resolverLabel={text("resolvedByLabel")}
          resolvedByText={text("resolverStoreSecondManager")}
        />
      )}
      {ticket.pauseReason && (
        <BlockerNotice
          reason={`${text("pauseReason")}: ${ticket.pauseReason}`}
        />
      )}

      {canAssign && (ticket.status === "QUEUED" || ticket.status === "ASSIGNED") && (
        <section className="content-card production-form-card">
          <h3>{text("assignTicket")}</h3>
          <form
            className="production-inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              assignmentMutation.mutate();
            }}
          >
            <label className="workflow-field">
              <span>{text("assignedWorker")}</span>
              <select value={assigneeId ?? ticket.assignedTo?.id ?? ""} onChange={(event) => setAssigneeId(event.target.value)}>
                <option value="">{text("unassigned")}</option>
                {(workersQuery.data?.data ?? []).map((worker) => (
                  <option value={worker.id} key={worker.id}>{worker.fullName}</option>
                ))}
              </select>
            </label>
            <button className="secondary-button" type="submit" disabled={assignmentMutation.isPending || workersQuery.isPending}>
              {text("assignTicket")}
            </button>
          </form>
        </section>
      )}

      <section className="content-card production-form-card">
        <h3>{text("ticketDetails")}</h3>
        <div className="production-ticket-meta">
          <span>{text("client")}: {ticket.clientName ?? "—"}</span>
          <span>
            {text("dueDate")}: {ticket.deliveryDeadline
              ? formatDateForUser(ticket.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN")
              : "—"}
          </span>
          <span>{text("assignedWorker")}: {ticket.assignedTo?.fullName ?? text("unassigned")}</span>
          <span>{text("outputHistory")}: {outputTotal} / {ticket.targetQuantity}</span>
        </div>
        {ticket.approvedProof && (
          <ApprovedProofCard proof={ticket.approvedProof} language={language} />
        )}
        {ticket.status === "IN_PROGRESS" && (
          <div className="guided-steps" aria-label={text("ticketDetails")}>
            {ticket.kind === "SAMPLE" && (
              <div className={`guided-step-item ${hasSamplePhoto ? "step-done" : "step-next"}`}>
                <span className="guided-step-badge">{hasSamplePhoto ? "✓" : "1"}</span>
                <div>
                  <strong>{text("samplePhoto")}</strong>
                  <small>{hasSamplePhoto ? text("statusDone") : text("needSamplePhotoHint")}</small>
                </div>
              </div>
            )}
            <div className={`guided-step-item ${hasMatchedOutput ? "step-done" : hasSamplePhoto ? "step-next" : ""}`}>
              <span className="guided-step-badge">{hasMatchedOutput ? "✓" : ticket.kind === "SAMPLE" ? "2" : "1"}</span>
              <div>
                <strong>{text("stepOutputTitle")}</strong>
                <small>{outputTotal} / {ticket.targetQuantity} {ticket.line.unit}</small>
              </div>
            </div>
            <div className={`guided-step-item ${canComplete ? "step-next" : ""}`}>
              <span className="guided-step-badge">{ticket.kind === "SAMPLE" ? "3" : "2"}</span>
              <div>
                <strong>{text("stepFinishTitle")}</strong>
                <small>{canComplete ? text("readyToFinishHint") : `${text("remainingLabel")}: ${remainingQty}`}</small>
              </div>
            </div>
          </div>
        )}
        <div className="production-action-row">
          {(ticket.status === "QUEUED" || ticket.status === "ASSIGNED") && (
            <button className="primary-button" type="button" onClick={() => actionMutation.mutate("start")} disabled={actionMutation.isPending}>
              {text("startTicket")}
            </button>
          )}
          {ticket.status === "IN_PROGRESS" && (
            <div className="ticket-complete-bar" style={{ width: "100%" }}>
              <div>
                <p className="ticket-complete-hint">
                  {!hasSamplePhoto
                    ? text("needSamplePhotoHint")
                    : !hasMatchedOutput
                      ? text("needOutputHint")
                      : text("readyToFinishHint")}
                </p>
              </div>
              <div className="inventory-row-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setPauseFormOpen((current) => !current)}
                  disabled={actionMutation.isPending}
                >
                  {text("pauseTicket")}
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => actionMutation.mutate("complete")}
                  disabled={!canComplete || actionMutation.isPending}
                >
                  {text("completeTicket")}
                </button>
              </div>
            </div>
          )}
          {ticket.status === "PAUSED" && (
            <button className="primary-button" type="button" onClick={() => actionMutation.mutate("resume")} disabled={actionMutation.isPending}>
              {text("resumeTicket")}
            </button>
          )}
        </div>
      </section>
      <ActionDrawer
        open={ticket.status === "IN_PROGRESS" && pauseFormOpen}
        title={text("pauseTicket")}
        subtitle={`${ticket.orderNumber} · ${ticket.line.description}`}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setPauseFormOpen(false)}
      >
        <form
          className="page-stack"
          onSubmit={(event) => {
            event.preventDefault();
            actionMutation.mutate("pause");
          }}
        >
          <label className="workflow-field">
            <span>{text("pauseReason")} · {text("required")}</span>
            <textarea
              aria-label={text("pauseReason")}
              value={pauseReason}
              onChange={(event) => setPauseReason(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder={text("pauseReasonPlaceholder")}
              required
            />
          </label>
          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={() => setPauseFormOpen(false)}>{text("cancel")}</button>
            <button className="primary-button" type="submit" disabled={!pauseReason.trim() || actionMutation.isPending}>
              {actionMutation.isPending ? text("saving") : text("pauseTicket")}
            </button>
          </div>
        </form>
      </ActionDrawer>

      {ticket.status === "IN_PROGRESS" && ticket.kind === "SAMPLE" && (
        <section className="content-card production-form-card">
          <h3>{text("samplePhoto")}</h3>
          <p>{text("samplePhotoHelp")}</p>
          <form className="production-inline-form" onSubmit={(event) => {
            event.preventDefault();
            photoMutation.mutate();
          }}>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={(event) => setSamplePhoto(event.target.files?.[0] ?? null)}
            />
            <button className="secondary-button" type="submit" disabled={!samplePhoto || photoMutation.isPending}>
              <Upload size={15} /> {photoMutation.isPending ? text("uploadingFile") : text("uploadSamplePhoto")}
            </button>
          </form>
          {ticket.samplePhotos.length > 0 && (
            <ul className="production-photo-list">
              {ticket.samplePhotos.map((photo) => <li key={photo.id}>{photo.originalName} · {text("fileVersion")} {photo.version}</li>)}
            </ul>
          )}
        </section>
      )}

      {ticket.status === "IN_PROGRESS" && !hasMatchedOutput && (
        <section className="content-card production-form-card">
          <div className="card-heading">
            <div>
              <h3>{text("logOutput")}</h3>
              <p>{text("remainingLabel")}: {remainingQty} {ticket.line.unit}</p>
            </div>
            {ticket.line.itemType !== "GARMENT" && remainingQty > 0 && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setGoodQuantity(String(remainingQty));
                  setScrapQuantity("0");
                }}
              >
                {text("fillRemaining")} ({remainingQty})
              </button>
            )}
          </div>
          <form className="page-stack" onSubmit={submitOutput}>
            <div className="production-quantity-grid">
              <label className="workflow-field">
                <span>
                  {text("goodQuantity")}
                  {ticket.line.itemType === "GARMENT" ? ` (${text("autoTotalSizesHint")})` : ""}
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={goodQuantity}
                  readOnly={ticket.line.itemType === "GARMENT"}
                  onChange={(event) => setGoodQuantity(event.target.value)}
                  required
                />
              </label>
              <label className="workflow-field">
                <span>{text("scrapQuantity")}</span>
                <input type="number" min="0" step="0.001" value={scrapQuantity} onChange={(event) => setScrapQuantity(event.target.value)} required />
              </label>
            </div>
            {ticket.line.itemType === "GARMENT" && (
              <fieldset className="workflow-field production-size-fieldset">
                <legend>{text("garmentSizeBreakdown")}</legend>
                <div className="production-size-grid">
                  {garmentSizeKeys.map((size) => (
                    <label key={size}>
                      <span>{size}</span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={garmentSizes[size]}
                        onChange={(event) => updateGarmentSize(size, event.target.value)}
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <button className="primary-button" type="submit" disabled={outputMutation.isPending}>
              <ClipboardList size={16} /> {outputMutation.isPending ? text("saving") : text("saveOutput")}
            </button>
          </form>
        </section>
      )}

      <section className="content-card production-form-card">
        <h3>{text("outputHistory")}</h3>
        {ticket.outputs.length ? (
          <ul className="production-output-list">
            {ticket.outputs.map((output) => (
              <li key={output.id}>
                <strong>{text("goodQuantity")}: {output.goodQuantity} · {text("scrapQuantity")}: {output.scrapQuantity}</strong>
                <small>{output.reportedBy.fullName} · {formatDateForUser(output.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</small>
              </li>
            ))}
          </ul>
        ) : <p>{text("noOutput")}</p>}
      </section>
      {(ticket.kind === "MASS" || ticket.kind === "SAMPLE") && ((ticket.materialUsage?.length ?? 0) > 0 || (canAssign && ["IN_PROGRESS", "PAUSED", "COMPLETED"].includes(ticket.status))) && (
        <section className="content-card production-form-card">
          <h3>{text("materialUsageTitle")}</h3>
          {ticket.materialUsage && ticket.materialUsage.length > 0 && (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{text("material")}</th>
                    <th>{text("plannedQty")}</th>
                    <th>{text("actualUsedQty")}</th>
                    <th>{text("returnedQty")}</th>
                    <th>{text("varianceQty")}</th>
                  </tr>
                </thead>
                <tbody>
                  {ticket.materialUsage.map((row) => (
                    <tr key={row.itemId}>
                      <td><strong>{row.itemName}</strong></td>
                      <td>{row.plannedQuantity} {row.unit}</td>
                      <td>{row.actualUsedQuantity} {row.unit}</td>
                      <td>{row.returnedQuantity} {row.unit}</td>
                      <td>{row.varianceQuantity} {row.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {canAssign &&
            ["IN_PROGRESS", "PAUSED", "COMPLETED"].includes(ticket.status) &&
            (ticket.activeItems?.length ?? 0) > 0 &&
            (ticket.floorLocations?.length ?? 0) > 0 && (
              <form
                className="production-inline-form"
                style={{ marginTop: "14px" }}
                onSubmit={(event) => {
                  event.preventDefault();
                  setAdjNotice("");
                  usageMutation.mutate();
                }}
              >
                <label className="workflow-field">
                  <span>{text("material")}</span>
                  <select
                    value={adjItemId || ticket.activeItems?.[0]?.id || ""}
                    onChange={(event) => setAdjItemId(event.target.value)}
                  >
                    {ticket.activeItems?.map((item) => (
                      <option key={item.id} value={item.id}>{item.name} ({item.unit})</option>
                    ))}
                  </select>
                </label>
                <label className="workflow-field">
                  <span>{text("location")}</span>
                  <select
                    value={adjLocationId || ticket.floorLocations?.[0]?.id || ""}
                    onChange={(event) => setAdjLocationId(event.target.value)}
                  >
                    {ticket.floorLocations?.map((loc) => (
                      <option key={loc.id} value={loc.id}>{loc.name}</option>
                    ))}
                  </select>
                </label>
                <label className="workflow-field">
                  <span>{text("reportType")}</span>
                  <select
                    value={adjType}
                    onChange={(event) => setAdjType(event.target.value as "EXTRA_ISSUE" | "RETURN")}
                  >
                    <option value="EXTRA_ISSUE">{text("extraIssue")}</option>
                    <option value="RETURN">{text("returnUnused")}</option>
                  </select>
                </label>
                <label className="workflow-field">
                  <span>{text("quantity")}</span>
                  <input
                    required
                    inputMode="decimal"
                    pattern="^\d+(\.\d{1,3})?$"
                    placeholder="1.000"
                    value={adjQuantity}
                    onChange={(event) => setAdjQuantity(event.target.value)}
                  />
                </label>
                <label className="workflow-field">
                  <span>{text("notes")}</span>
                  <input
                    value={adjNotes}
                    onChange={(event) => setAdjNotes(event.target.value)}
                  />
                </label>
                <button
                  className="secondary-button"
                  type="submit"
                  disabled={usageMutation.isPending || !adjQuantity.trim()}
                >
                  {text("adjustUsage")}
                </button>
              </form>
            )}
          {adjNotice && <p className="form-feedback success" role="status">{adjNotice}</p>}
        </section>
      )}
      {ticketActionError && <p className="form-error" role="alert">{ticketActionError}</p>}
    </div>
  );
}

function ApprovedProofCard({
  proof,
  language,
}: {
  proof: NonNullable<ProductionTicket["approvedProof"]>;
  language: Language;
}) {
  const text = (key: TranslationKey) => translate(language, key);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewQuery = useQuery({
    queryKey: ["production-proof-preview", proof.id],
    queryFn: () => apiClient.requestBlob(proof.thumbnailUrl!),
    enabled: Boolean(proof.thumbnailUrl),
  });
  const downloadMutation = useMutation({
    mutationFn: async () => {
      const blob = await apiClient.requestBlob(proof.downloadUrl);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = proof.originalName;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });

  useEffect(() => {
    if (!previewQuery.data) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(previewQuery.data);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [previewQuery.data]);

  return (
    <div style={{ display: "flex", gap: "12px", alignItems: "center", marginTop: "12px", flexWrap: "wrap" }}>
      {previewUrl && (
        <img
          src={previewUrl}
          alt={proof.originalName}
          style={{ maxWidth: "120px", maxHeight: "90px", borderRadius: "6px", border: "1px solid var(--line)" }}
        />
      )}
      <div style={{ display: "grid", gap: "4px" }}>
        <strong>{text("approvedDesignProof")} · {text("fileVersion")} {proof.version}</strong>
        <small>{proof.originalName}</small>
        <button
          className="secondary-button"
          type="button"
          disabled={downloadMutation.isPending}
          onClick={() => downloadMutation.mutate()}
        >
          <Download size={14} /> {text("downloadApprovedProof")}
        </button>
      </div>
    </div>
  );
}

export function OutputLoggerPage({ language }: { language: Language }) {
  const text = (key: TranslationKey) => translate(language, key);
  const query = useQuery({
    queryKey: ["production-output-tickets"],
    queryFn: () => apiClient.request<{ data: ProductionTicket[] }>("/production/tickets?status=IN_PROGRESS"),
    refetchInterval: 30_000,
  });
  if (query.isPending) return <p className="state-message">{text("loading")}</p>;
  if (query.error) {
    return (
      <div className="state-message state-error" role="alert">
        <p>{getProductionErrorMessage(query.error, text("loadFailed"))}</p>
        <button className="secondary-button" type="button" onClick={() => void query.refetch()}>{text("retry")}</button>
      </div>
    );
  }
  const tickets = query.data?.data ?? [];
  return (
    <div className="page-stack production-page">
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{text("productionGroup")}</p>
          <h2>{text("outputLogger")}</h2>
          <p>{text("productionTicketsDescription")}</p>
        </div>
      </div>
      {tickets.length ? (
        <div className="production-ticket-list">
          {tickets.map((ticket) => (
            <Link className="production-ticket-card content-card" to={`/floor-tickets/${encodeURIComponent(ticket.id)}`} key={ticket.id}>
              <span className="production-ticket-icon"><ClipboardList size={18} /></span>
              <span className="production-ticket-copy">
                <strong>{ticket.orderNumber} · {ticket.line.description}</strong>
                <small>{text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")} · {ticket.assignedTo?.fullName ?? text("unassigned")}</small>
              </span>
              <span className="secondary-button">{text("logOutput")}</span>
            </Link>
          ))}
        </div>
      ) : <section className="content-card state-message">{text("noOutput")}</section>}
    </div>
  );
}
