import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, CheckCircle2, ClipboardList, Download, PackageCheck, PauseCircle, Play, Printer, Upload, UserCheck } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { BlockerNotice } from "../../components/ui/BlockerNotice";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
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

function ticketBadgeTone(status: TicketStatus): "slate" | "amber" | "emerald" | "crimson" {
  if (status === "COMPLETED") return "emerald";
  if (status === "IN_PROGRESS") return "emerald";
  if (status === "PAUSED") return "amber";
  if (status === "WAITING_MATERIALS") return "crimson";
  return "slate";
}

function ticketBadgeIcon(status: TicketStatus): "clock" | "play" | "pause" | "done" | "blocked" {
  if (status === "COMPLETED") return "done";
  if (status === "IN_PROGRESS") return "play";
  if (status === "PAUSED") return "pause";
  if (status === "WAITING_MATERIALS") return "blocked";
  return "clock";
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

  const allTickets = query.data?.data ?? [];
  const countActive = allTickets.filter((t) => t.status !== "COMPLETED").length;
  const countInProgress = allTickets.filter((t) => t.status === "IN_PROGRESS").length;
  const countPaused = allTickets.filter((t) => t.status === "PAUSED").length;
  const countCompleted = allTickets.filter((t) => t.status === "COMPLETED").length;
  const tickets = allTickets
    .filter((ticket) => {
      if (statusFilter === "ACTIVE") return ticket.status !== "COMPLETED";
      if (statusFilter === "ALL") return true;
      return ticket.status === statusFilter;
    })
    .sort((a, b) => {
      const rank = (s: TicketStatus) => (s === "IN_PROGRESS" ? 0 : s === "PAUSED" ? 1 : s === "ASSIGNED" ? 2 : s === "QUEUED" ? 3 : 4);
      return rank(a.status) - rank(b.status);
    });
  const { page, setPage, totalPages, pagedItems: pagedTickets } = usePagination(tickets, 10, statusFilter);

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
            ["ACTIVE", `${text("activeOrders")} (${countActive})`],
            ["IN_PROGRESS", `${text("ticketStatusInProgress")} (${countInProgress})`],
            ["PAUSED", `${text("ticketStatusPaused")} (${countPaused})`],
            ["COMPLETED", `${text("ticketStatusCompleted")} (${countCompleted})`],
            ["ALL", `${text("allStatuses")} (${allTickets.length})`],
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

      {pagedTickets.length ? (
        <>
          <div className="ticket-card-grid">
            {pagedTickets.map((ticket) => {
              const loggedTotal = ticket.outputs.reduce(
                (sum, entry) => sum + Number(entry.goodQuantity) + Number(entry.scrapQuantity),
                0,
              );
              const targetTotal = Math.max(0, Number(ticket.targetQuantity));
              const pct = targetTotal > 0 ? Math.min(100, Math.round((loggedTotal / targetTotal) * 100)) : 0;
              const remaining = Math.max(0, Number((targetTotal - loggedTotal).toFixed(3)));
              const ctaLabel =
                ticket.status === "QUEUED" || ticket.status === "ASSIGNED"
                  ? text("startTicket")
                  : ticket.status === "IN_PROGRESS"
                    ? text("logOutput")
                    : ticket.status === "PAUSED"
                      ? text("resumeTicket")
                      : text("openActionLabel");
              return (
                <Link
                  className="content-card ticket-card-v2"
                  to={`/floor-tickets/${encodeURIComponent(ticket.id)}`}
                  key={ticket.id}
                >
                  <div className="ticket-card-v2-head">
                    <div className="ticket-card-v2-badges">
                      <span className="ticket-order-chip">{ticket.orderNumber}</span>
                      <StatusBadge
                        label={text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")}
                        tone="neutral"
                      />
                    </div>
                    <StatusBadge
                      label={text(ticketStatusKeys[ticket.status])}
                      tone={ticketBadgeTone(ticket.status)}
                      icon={ticketBadgeIcon(ticket.status)}
                    />
                  </div>

                  <div className="ticket-card-v2-body">
                    <strong>{ticket.line.description}</strong>
                    <div className="ticket-card-v2-meta">
                      <span>{ticket.floorScope === "PRINTING" ? <Printer size={14} /> : <PackageCheck size={14} />} {ticket.assignedTo?.fullName ?? text("unassigned")}</span>
                      {ticket.deliveryDeadline && (
                        <span>{text("dueDate")}: {formatDateForUser(ticket.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN")}</span>
                      )}
                    </div>
                    {ticket.pauseReason && <small className="danger-text">{ticket.pauseReason}</small>}
                  </div>

                  <div className="ticket-progress-block">
                    <div className="ticket-progress-labels">
                      <span>{text("loggedQtyLabel")}: <strong>{loggedTotal} / {ticket.targetQuantity} {ticket.line.unit}</strong></span>
                      <span>{remaining > 0 ? `${text("remainingLabel")}: ${remaining}` : `${pct}%`}</span>
                    </div>
                    <div className="ticket-progress-track" aria-hidden="true">
                      <div className="ticket-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="ticket-card-v2-footer">
                    <span className={ticket.status === "COMPLETED" ? "secondary-button ticket-card-cta" : "primary-button ticket-card-cta"}>
                      {ctaLabel} <ArrowUpRight size={15} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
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
  const [assignDrawerOpen, setAssignDrawerOpen] = useState(false);
  const [showPhotoForm, setShowPhotoForm] = useState(false);
  const [ticketTab, setTicketTab] = useState<"work" | "proof" | "history">("work");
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
    onSuccess: async () => {
      setAssignDrawerOpen(false);
      showSuccessToast(text("toastAssignmentSaved"));
      await refreshTicket();
    },
  });
  const actionMutation = useMutation({
    mutationFn: (action: "start" | "pause" | "resume" | "complete") => apiClient.request(
      `/production/tickets/${encodeURIComponent(ticketId!)}/actions`,
      {
        method: "POST",
        body: JSON.stringify(action === "pause" ? { action, reason: pauseReason } : { action }),
      },
    ),
    onSuccess: async (_data, action) => {
      setPauseReason("");
      setPauseFormOpen(false);
      const toastKey =
        action === "start"
          ? "toastTicketStarted"
          : action === "pause"
            ? "toastTicketPaused"
            : action === "resume"
              ? "toastTicketResumed"
              : "toastTicketCompleted";
      showSuccessToast(text(toastKey));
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
      showSuccessToast(text("toastOutputSaved"));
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
      setShowPhotoForm(false);
      showSuccessToast(text("toastSamplePhotoUploaded"));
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
      showSuccessToast(text("usageAdjusted"));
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
  const progressPct = targetNum > 0 ? Math.min(100, Math.round((outputTotal / targetNum) * 100)) : 0;
  const hasSamplePhoto = ticket.kind !== "SAMPLE" || ticket.samplePhotos.length > 0;
  const hasMatchedOutput = Math.abs(targetNum - outputTotal) < 0.0001;
  const canComplete = hasSamplePhoto && hasMatchedOutput;
  const enteredOutputTotal = Number(goodQuantity || 0) + Number(scrapQuantity || 0);
  const outputNotPositive = enteredOutputTotal <= 0;
  const outputExceedsRemaining = enteredOutputTotal > remainingQty + 0.0001;
  const isActiveJobConflict =
    mutationError instanceof ApiError && mutationError.code === "ACTIVE_JOB_IN_PROGRESS";
  const ticketActionError = mutationError && !isActiveJobConflict
    ? getProductionErrorMessage(mutationError, text("apiUnavailable"))
    : null;

  function fillRemainingOutput() {
    if (!ticket || remainingQty <= 0) return;
    setScrapQuantity("0");
    if (ticket.line.itemType !== "GARMENT") {
      setGoodQuantity(String(remainingQty));
      return;
    }
    const spec = ticket.line.specification;
    const rawTargets =
      spec && typeof spec === "object" && !Array.isArray(spec) && "sizeQuantities" in spec
        ? (spec as { sizeQuantities?: Record<string, unknown> }).sizeQuantities
        : null;
    const nextSizes: Record<SizeKey, string> = {
      S: "0", M: "0", L: "0", XL: "0", "2XL": "0", "3XL": "0",
    };
    const loggedBySize = ticket.outputs.reduce<Record<SizeKey, number>>(
      (acc, output) => {
        for (const key of garmentSizeKeys) {
          acc[key] += Number(output.garmentSizes?.[key] ?? 0);
        }
        return acc;
      },
      { S: 0, M: 0, L: 0, XL: 0, "2XL": 0, "3XL": 0 },
    );
    let budget = Math.floor(remainingQty);
    for (const key of garmentSizeKeys) {
      if (budget <= 0) break;
      const ordered = Number(rawTargets?.[key] ?? 0);
      const avail = Math.max(0, ordered - loggedBySize[key]);
      const alloc = Math.min(avail, budget);
      nextSizes[key] = String(alloc);
      budget -= alloc;
    }
    const allocatedTotal = garmentSizeKeys.reduce((sum, key) => sum + Number(nextSizes[key]), 0);
    setGarmentSizes(nextSizes);
    setGoodQuantity(String(allocatedTotal));
  }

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
    if (outputNotPositive || outputExceedsRemaining) return;
    outputMutation.mutate();
  }

  return (
    <div className="page-stack production-page">
      <PageHeader
        backTo="/floor-tickets"
        backLabel={text("floorTickets")}
        eyebrow={`${ticket.orderNumber} · ${text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")}`}
        title={ticket.line.description}
        subtitle={`${ticket.clientName ?? "—"} · ${ticket.assignedTo?.fullName ?? text("unassigned")}`}
        secondaryActions={
          <div className="inventory-row-actions">
            {canAssign && ticket.status !== "COMPLETED" && (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setAssignDrawerOpen(true)}
              >
                <UserCheck size={15} /> {text("assignTicket")}
              </button>
            )}
            <StatusBadge
              label={text(ticketStatusKeys[ticket.status])}
              tone={ticketBadgeTone(ticket.status)}
              icon={ticketBadgeIcon(ticket.status)}
            />
          </div>
        }
      />

      {ticket.status === "WAITING_MATERIALS" && (
        <BlockerNotice
          reason={text("waitingMaterialsNotice")}
          resolverLabel={text("resolvedByLabel")}
          resolvedByText={text("resolverStoreSecondManager")}
        />
      )}
      {ticket.pauseReason && (
        <BlockerNotice reason={`${text("pauseReason")}: ${ticket.pauseReason}`} />
      )}
      {isActiveJobConflict && (
        <BlockerNotice
          reason={mutationError.message || text("activeJobBlockedHint")}
          action={(
            <Link className="secondary-button" to="/floor-tickets">
              {text("openActiveJobBtn")}
            </Link>
          )}
        />
      )}

      <section className="content-card ticket-hero-card">
        <div className="ticket-hero-summary">
          <div className="ticket-progress-labels">
            <span>
              {text("loggedQtyLabel")}: <strong>{outputTotal} / {ticket.targetQuantity} {ticket.line.unit}</strong>
            </span>
            <span>
              {remainingQty > 0 ? `${remainingQty} ${ticket.line.unit} ${text("remainingUnitsShort")}` : "100%"}
            </span>
          </div>
          <div className="ticket-progress-track ticket-progress-track-lg" aria-label={`${progressPct}%`}>
            <div className="ticket-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="ticket-active-step-bar">
          <div className="ticket-active-step-copy">
            <span className="eyebrow">{text("nextStepTitle")}</span>
            <strong>
              {ticket.status === "QUEUED" || ticket.status === "ASSIGNED"
                ? text("productionStepStart")
                : ticket.status === "PAUSED"
                  ? text("resumeJobBtn")
                  : ticket.status === "COMPLETED"
                    ? text("ticketStatusCompleted")
                    : !hasSamplePhoto
                      ? text("productionStepSamplePhoto")
                      : !hasMatchedOutput
                        ? text("productionStepLogOutput")
                        : text("productionStepFinish")}
            </strong>
          </div>
          <div className="ticket-hero-actions">
            {(ticket.status === "QUEUED" || ticket.status === "ASSIGNED") && (
              <button className="primary-button ticket-big-btn" type="button" onClick={() => actionMutation.mutate("start")} disabled={actionMutation.isPending}>
                <Play size={17} /> {text("productionStepStart")}
              </button>
            )}
            {ticket.status === "PAUSED" && (
              <button className="primary-button ticket-big-btn" type="button" onClick={() => actionMutation.mutate("resume")} disabled={actionMutation.isPending}>
                <Play size={17} /> {text("resumeJobBtn")}
              </button>
            )}
            {ticket.status === "IN_PROGRESS" && (
              <>
                {canComplete && (
                  <button
                    className="primary-button ticket-big-btn"
                    type="button"
                    onClick={() => actionMutation.mutate("complete")}
                    disabled={actionMutation.isPending}
                  >
                    <CheckCircle2 size={17} /> {text("productionStepFinish")}
                  </button>
                )}
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setPauseFormOpen(true)}
                  disabled={actionMutation.isPending}
                >
                  <PauseCircle size={16} /> {text("holdJobWithReason")}
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {ticketActionError && <p className="form-error" role="alert">{ticketActionError}</p>}

      <div className="order-section-tabs" role="tablist" aria-label={text("ticketDetails")}>
        <button
          type="button"
          role="tab"
          aria-selected={ticketTab === "work"}
          className={`order-section-tab${ticketTab === "work" ? " active" : ""}`}
          onClick={() => setTicketTab("work")}
        >
          {text("workAndOutputTab")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={ticketTab === "proof"}
          className={`order-section-tab${ticketTab === "proof" ? " active" : ""}`}
          onClick={() => setTicketTab("proof")}
        >
          {text("proofAndDetailsTab")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={ticketTab === "history"}
          className={`order-section-tab${ticketTab === "history" ? " active" : ""}`}
          onClick={() => setTicketTab("history")}
        >
          {text("historyAndMaterialsTab")} ({ticket.outputs.length})
        </button>
      </div>

      {ticketTab === "work" && (
        <div className="page-stack">
          {ticket.status === "IN_PROGRESS" && ticket.kind === "SAMPLE" && ticket.samplePhotos.length > 0 && !showPhotoForm && (
            <section className="content-card ticket-photo-verified-bar">
              <div className="ticket-photo-verified-info">
                <CheckCircle2 size={18} className="verified-icon" aria-hidden="true" />
                <div>
                  <strong>{text("samplePhotoVerified")}</strong>
                  <small>
                    {ticket.samplePhotos[ticket.samplePhotos.length - 1]?.originalName} · {text("fileVersion")}{" "}
                    {ticket.samplePhotos[ticket.samplePhotos.length - 1]?.version}
                  </small>
                </div>
              </div>
              <button
                type="button"
                className="secondary-button compact-btn"
                onClick={() => setShowPhotoForm(true)}
              >
                {text("updateSamplePhoto")}
              </button>
            </section>
          )}

          {ticket.status === "IN_PROGRESS" && ticket.kind === "SAMPLE" && (ticket.samplePhotos.length === 0 || showPhotoForm) && (
            <section className="content-card production-form-card">
              <div className="card-heading">
                <div>
                  <h3>{text("samplePhoto")}</h3>
                  <p>{text("samplePhotoHelp")}</p>
                </div>
                {showPhotoForm && (
                  <button
                    type="button"
                    className="secondary-button compact-btn"
                    onClick={() => setShowPhotoForm(false)}
                  >
                    {text("cancel")}
                  </button>
                )}
              </div>
              <form
                className="production-inline-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  photoMutation.mutate();
                }}
              >
                <label className="secondary-button file-picker-button">
                  <Upload size={16} />
                  <span>{samplePhoto ? samplePhoto.name : text("chooseSamplePhoto")}</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    onChange={(event) => setSamplePhoto(event.target.files?.[0] ?? null)}
                  />
                </label>
                <button className="primary-button ticket-big-btn" type="submit" disabled={!samplePhoto || photoMutation.isPending}>
                  <Upload size={16} /> {photoMutation.isPending ? text("uploadingFile") : text("uploadSamplePhoto")}
                </button>
              </form>
            </section>
          )}

          {ticket.status === "IN_PROGRESS" && hasSamplePhoto && !hasMatchedOutput ? (
            <section className="content-card production-form-card">
              <div className="card-heading">
                <div>
                  <h3>{text("logOutput")}</h3>
                  <p>{text("remainingLabel")}: {remainingQty} {ticket.line.unit}</p>
                </div>
                {remainingQty > 0 && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={fillRemainingOutput}
                  >
                    {text("fillRemainingQty")} ({remainingQty})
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
                {outputExceedsRemaining && (
                  <p className="inline-form-error" role="alert">{text("outputExceedsRemaining")}</p>
                )}
                <button
                  className="primary-button ticket-big-btn"
                  type="submit"
                  disabled={outputMutation.isPending || outputNotPositive || outputExceedsRemaining}
                >
                  <ClipboardList size={17} /> {outputMutation.isPending ? text("saving") : text("saveOutput")}
                </button>
              </form>
            </section>
          ) : (
            <section className="content-card">
              <p className="ticket-complete-hint">
                {ticket.status === "COMPLETED"
                  ? text("ticketStatusCompleted")
                  : canComplete
                    ? text("readyToFinishHint")
                    : text("needSamplePhotoHint")}
              </p>
            </section>
          )}
        </div>
      )}

      {ticketTab === "proof" && (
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
            <span>{text("floor")}: {ticket.floorScope === "PRINTING" ? text("largeFormat") : text("garment")}</span>
          </div>
          {ticket.approvedProof ? (
            <ApprovedProofCard proof={ticket.approvedProof} language={language} />
          ) : (
            <p className="dashboard-empty-inline">{text("noDesignFiles")}</p>
          )}
        </section>
      )}

      {ticketTab === "history" && (
        <div className="page-stack">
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
                      disabled={usageMutation.isPending || Number(adjQuantity) <= 0}
                    >
                      {text("adjustUsage")}
                    </button>
                  </form>
                )}
              {adjNotice && <p className="form-feedback success" role="status">{adjNotice}</p>}
            </section>
          )}
        </div>
      )}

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

      <ActionDrawer
        open={canAssign && assignDrawerOpen}
        title={text("assignTicket")}
        subtitle={`${ticket.orderNumber} · ${ticket.line.description}`}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setAssignDrawerOpen(false)}
      >
        <form
          className="page-stack"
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
          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={() => setAssignDrawerOpen(false)}>{text("cancel")}</button>
            <button className="primary-button" type="submit" disabled={assignmentMutation.isPending || workersQuery.isPending}>
              {assignmentMutation.isPending ? text("saving") : text("assignTicket")}
            </button>
          </div>
        </form>
      </ActionDrawer>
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
  const tickets = query.data?.data ?? [];
  const { page, setPage, totalPages, pagedItems: pagedTickets } = usePagination(tickets, 10);
  if (query.isPending) return <p className="state-message">{text("loading")}</p>;
  if (query.error) {
    return (
      <div className="state-message state-error" role="alert">
        <p>{getProductionErrorMessage(query.error, text("loadFailed"))}</p>
        <button className="secondary-button" type="button" onClick={() => void query.refetch()}>{text("retry")}</button>
      </div>
    );
  }
  return (
    <div className="page-stack production-page">
      <PageHeader
        eyebrow={text("productionGroup")}
        title={text("outputLogger")}
        subtitle={text("productionTicketsDescription")}
      />
      {pagedTickets.length ? (
        <>
          <div className="ticket-card-grid">
            {pagedTickets.map((ticket) => {
              const loggedTotal = ticket.outputs.reduce(
                (sum, entry) => sum + Number(entry.goodQuantity) + Number(entry.scrapQuantity),
                0,
              );
              const targetTotal = Math.max(0, Number(ticket.targetQuantity));
              const pct = targetTotal > 0 ? Math.min(100, Math.round((loggedTotal / targetTotal) * 100)) : 0;
              return (
                <Link className="content-card ticket-card-v2" to={`/floor-tickets/${encodeURIComponent(ticket.id)}`} key={ticket.id}>
                  <div className="ticket-card-v2-head">
                    <div className="ticket-card-v2-badges">
                      <span className="ticket-order-chip">{ticket.orderNumber}</span>
                      <StatusBadge label={text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")} tone="neutral" />
                    </div>
                    <StatusBadge label={text(ticketStatusKeys[ticket.status])} tone="emerald" icon="play" />
                  </div>
                  <div className="ticket-card-v2-body">
                    <strong>{ticket.line.description}</strong>
                    <small>{ticket.assignedTo?.fullName ?? text("unassigned")}</small>
                  </div>
                  <div className="ticket-progress-block">
                    <div className="ticket-progress-labels">
                      <span>{text("loggedQtyLabel")}: <strong>{loggedTotal} / {ticket.targetQuantity} {ticket.line.unit}</strong></span>
                      <span>{pct}%</span>
                    </div>
                    <div className="ticket-progress-track" aria-hidden="true">
                      <div className="ticket-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="ticket-card-v2-footer">
                    <span className="primary-button ticket-card-cta">
                      <ClipboardList size={15} /> {text("logOutput")}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : <section className="content-card state-message">{text("noOutput")}</section>}
    </div>
  );
}
