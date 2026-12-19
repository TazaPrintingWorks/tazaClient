import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, ClipboardList, Clock, Eye, PauseCircle, Play, ShieldAlert, UserCheck } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { BlockerNotice } from "../../components/ui/BlockerNotice";
import { formatRemainingCountdown } from "../../components/ui/CountdownAccountabilityWatcher";
import { IncompleteActionDialog } from "../../components/ui/IncompleteActionDialog";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { loadActionDraft, removeActionDraft, saveActionDraft } from "../../lib/actionDraftStore";
import { speakActionAlert } from "../../lib/alertAudio";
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
  kind: "SAMPLE" | "MASS";
  status: TicketStatus;
  floorScope: TicketFloor;
  revision: number;
  targetQuantity: string;
  dueDateTime?: string | null;
  urgencyLevel?: "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY" | null;
  acceptedAt?: string | null;
  acceptedBy?: { id: string; fullName: string } | null;
  waitingReason?: string | null;
  waitingSetAt?: string | null;
  downtimePausedSeconds?: number;
  materialSource?: "COMPANY_STOCK" | "CUSTOMER_SUPPLIED";
  clientMaterialReceiptsCount?: number;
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

const pauseCauseKeys = {
  MACHINERY: "pauseCauseMachinery",
  MAINTENANCE: "pauseCauseMaintenance",
  MATERIAL_SETUP: "pauseCauseMaterialSetup",
  SHIFT_HANDOVER: "pauseCauseShiftHandover",
  MACHINE_BREAKDOWN: "pauseCauseMachineBreakdown",
  POWER_OUTAGE: "pauseCausePowerOutage",
  JAM: "pauseCauseJam",
  OTHER: "pauseCauseOther",
} as const satisfies Record<string, TranslationKey>;

type PauseCauseKey = keyof typeof pauseCauseKeys;

type WaitReasonCode =
  | "MATERIAL_NOT_AVAILABLE"
  | "CUSTOMER_MATERIAL_NOT_BROUGHT"
  | "FILE_DESIGN_ISSUE"
  | "CUSTOMER_APPROVAL_PENDING"
  | "MACHINE_PROBLEM"
  | "PAYMENT_NOT_CLEARED"
  | "POWER_INTERNET_ISSUE"
  | "OPERATOR_WORKLOAD"
  | "FINISHING_PENDING"
  | "DELIVERY_PICKUP_PENDING"
  | "ACTIVE_MACHINERY_OCCUPIED"
  | "PRE_PRODUCTION_MAINTENANCE"
  | "MATERIAL_SETUP_IN_PROGRESS"
  | "SHIFT_HANDOVER"
  | "OTHER";

type DowntimeReasonCode =
  | "MACHINE_BREAKDOWN"
  | "POWER_GRID_FAILURE"
  | "CONSUMABLE_JAM"
  | "OTHER";

const waitReasonOptions: Array<{ code: WaitReasonCode; key: TranslationKey }> = [
  { code: "MATERIAL_NOT_AVAILABLE", key: "waitReasonMaterialUnavailable" },
  { code: "CUSTOMER_MATERIAL_NOT_BROUGHT", key: "waitReasonCustomerMaterial" },
  { code: "FILE_DESIGN_ISSUE", key: "waitReasonFileDesignIssue" },
  { code: "CUSTOMER_APPROVAL_PENDING", key: "waitReasonCustomerApproval" },
  { code: "MACHINE_PROBLEM", key: "waitReasonMachineProblem" },
  { code: "PAYMENT_NOT_CLEARED", key: "waitReasonPaymentNotCleared" },
  { code: "POWER_INTERNET_ISSUE", key: "waitReasonPowerInternet" },
  { code: "OPERATOR_WORKLOAD", key: "waitReasonOperatorWorkload" },
  { code: "FINISHING_PENDING", key: "waitReasonFinishingPending" },
  { code: "DELIVERY_PICKUP_PENDING", key: "waitReasonDeliveryPickup" },
  { code: "OTHER", key: "waitReasonOther" },
];

const downtimeReasonOptions: Array<{ code: DowntimeReasonCode; key: TranslationKey }> = [
  { code: "MACHINE_BREAKDOWN", key: "downtimeMachineBreakdown" },
  { code: "POWER_GRID_FAILURE", key: "downtimePowerGrid" },
  { code: "CONSUMABLE_JAM", key: "downtimeConsumableJam" },
  { code: "OTHER", key: "downtimeOther" },
];

const urgencyLabelKey: Record<"LOW" | "MEDIUM" | "HIGH" | "EMERGENCY", TranslationKey> = {
  LOW: "urgencyLow",
  MEDIUM: "urgencyMedium",
  HIGH: "urgencyHigh",
  EMERGENCY: "urgencyEmergency",
};

function urgencyBadgeTone(urgency?: "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY" | null): "slate" | "amber" | "crimson" {
  if (urgency === "EMERGENCY") return "crimson";
  if (urgency === "HIGH") return "amber";
  return "slate";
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

export function FloorTicketsPage({
  language,
  section = "queue",
}: {
  language: Language;
  section?: "queue" | "in-production" | "completed";
}) {
  const { user } = useSession();
  const navigate = useNavigate();
  const { ticketId: paramTicketId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const text = (key: TranslationKey) => translate(language, key);
  const [queueTab, setQueueTab] = useState<"MASS" | "SAMPLE">("MASS");
  const [waitingTicket, setWaitingTicket] = useState<ProductionTicket | null>(null);
  const [waitReasonCode, setWaitReasonCode] = useState<WaitReasonCode>("MATERIAL_NOT_AVAILABLE");
  const [waitNotes, setWaitNotes] = useState("");
  const [modalTicketId, setModalTicketId] = useState<string | null>(() => paramTicketId ?? searchParams.get("ticketId"));
  const [modalInitialAction, setModalInitialAction] = useState<"pause" | "downtime" | "assign" | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const requestedId = paramTicketId ?? searchParams.get("ticketId");
    if (requestedId) {
      setModalTicketId(requestedId);
    }
  }, [paramTicketId, searchParams]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const isRestrictedFloorOrDesign = ["PRINT_OPERATOR", "GARMENT_OPERATOR", "DESIGNER"].includes(user?.role ?? "");
  const canViewFloorInventory = Boolean(
    user?.permissions.includes("floor-inventory:read") && !isRestrictedFloorOrDesign,
  );
  const canViewOrderDetail = Boolean(
    user?.permissions.includes("orders:read") && !isRestrictedFloorOrDesign,
  );

  const query = useQuery({
    queryKey: ["production-tickets"],
    queryFn: () => apiClient.request<{ data: ProductionTicket[] }>("/production/tickets"),
    refetchInterval: 30_000,
  });

  const quickActionMutation = useMutation({
    mutationFn: ({ ticketId, payload }: { ticketId: string; payload: Record<string, unknown> }) =>
      apiClient.request(`/production/tickets/${encodeURIComponent(ticketId)}/actions`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async (_data, vars) => {
      if (vars.payload.action === "accept") showSuccessToast(text("acceptedBadge"));
      if (vars.payload.action === "start") {
        showSuccessToast(text("toastTicketStarted"));
        openTicketModal(vars.ticketId);
      }
      if (vars.payload.action === "resume") {
        showSuccessToast(text("toastTicketResumed"));
        openTicketModal(vars.ticketId);
      }
      if (vars.payload.action === "wait") {
        setWaitingTicket(null);
        setWaitNotes("");
        showSuccessToast(text("waitingBadge"));
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["production-tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["production-ticket", vars.ticketId] }),
        queryClient.invalidateQueries({ queryKey: ["production-countdown-tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });

  function openTicketModal(id: string, initialAction: "pause" | "downtime" | "assign" | null = null) {
    setModalInitialAction(initialAction);
    setModalTicketId(id);
    const next = new URLSearchParams(searchParams);
    next.set("ticketId", id);
    setSearchParams(next, { replace: true });
  }

  function closeTicketModal() {
    setModalTicketId(null);
    setModalInitialAction(null);
    if (paramTicketId) {
      navigate("/floor-tickets", { replace: true });
      return;
    }
    if (searchParams.has("ticketId")) {
      const next = new URLSearchParams(searchParams);
      next.delete("ticketId");
      setSearchParams(next, { replace: true });
    }
  }

  const allTickets = query.data?.data ?? [];
  const activeInProgressTicket = allTickets.find((item) => item.status === "IN_PROGRESS") ?? null;
  const queuedTickets = allTickets.filter((t) =>
    ["QUEUED", "ASSIGNED", "WAITING_MATERIALS"].includes(t.status),
  );
  const countMass = queuedTickets.filter((t) => t.kind === "MASS").length;
  const countSample = queuedTickets.filter((t) => t.kind === "SAMPLE").length;

  const filteredTickets = allTickets
    .filter((ticket) => {
      if (section === "in-production") {
        return ticket.status === "IN_PROGRESS" || ticket.status === "PAUSED";
      }
      if (section === "completed") {
        return ticket.status === "COMPLETED";
      }
      return ["QUEUED", "ASSIGNED", "WAITING_MATERIALS"].includes(ticket.status) && ticket.kind === queueTab;
    })
    .sort((a, b) => {
      const rank = (s: TicketStatus) =>
        s === "IN_PROGRESS" ? 0 : s === "PAUSED" ? 1 : s === "ASSIGNED" ? 2 : s === "QUEUED" ? 3 : 4;
      return rank(a.status) - rank(b.status);
    });

  const { page, setPage, totalPages, pagedItems: pagedTickets } = usePagination(
    filteredTickets,
    10,
    `${section}-${queueTab}`,
  );

  const quickErrorIsActiveConflict =
    quickActionMutation.error instanceof ApiError && quickActionMutation.error.code === "ACTIVE_JOB_IN_PROGRESS";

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

  const pageTitle =
    section === "in-production"
      ? text("inProductionNav")
      : section === "completed"
        ? text("completedNav")
        : text("floorTickets");

  const emptyMessage =
    section === "in-production"
      ? text("noActiveProductionJobs")
      : section === "completed"
        ? text("noCompletedJobs")
        : text("noProductionTickets");

  return (
    <div className="page-stack production-page">
      <PageHeader
        eyebrow={text("productionGroup")}
        title={pageTitle}
        subtitle={text("productionTicketsDescription")}
      />

      {section === "queue" && (
        <div className="order-section-tabs" role="tablist" aria-label={text("floorTickets")}>
          <button
            type="button"
            className={`order-section-tab${queueTab === "MASS" ? " active" : ""}`}
            onClick={() => setQueueTab("MASS")}
          >
            {text("tabMassQueue")} ({countMass})
          </button>
          <button
            type="button"
            className={`order-section-tab${queueTab === "SAMPLE" ? " active" : ""}`}
            onClick={() => setQueueTab("SAMPLE")}
          >
            {text("tabSampleQueue")} ({countSample})
          </button>
          {canViewFloorInventory && (
            <Link className="order-section-tab" to="/floor-inventory">{text("tabLocalStore")}</Link>
          )}
        </div>
      )}

      {quickErrorIsActiveConflict && activeInProgressTicket && (
        <BlockerNotice
          reason={quickActionMutation.error instanceof ApiError ? quickActionMutation.error.message : text("activeJobBlockedHint")}
          action={(
            <button
              type="button"
              className="secondary-button compact-btn"
              onClick={() => openTicketModal(activeInProgressTicket.id)}
            >
              {text("openActiveJobBtn")} ({activeInProgressTicket.orderNumber})
            </button>
          )}
        />
      )}

      {quickActionMutation.error && !quickErrorIsActiveConflict && (
        <p className="inline-error" role="alert">
          {getProductionErrorMessage(quickActionMutation.error, text("saveFailed"))}
        </p>
      )}

      {pagedTickets.length ? (
        <>
          <div className="table-scroll">
            <table className="data-table production-queue-table">
              <thead><tr>
                <th>{text("orderNumber")}</th>
                <th>{text("client")}</th>
                <th>{text("workDescription")}</th>
                <th>{text("productionType")}</th>
                <th>{text("quantityProgress")}</th>
                <th>{text("dueDate")}</th>
                <th>{text("status")}</th>
                <th>{text("actions")}</th>
              </tr></thead>
              <tbody>
                {pagedTickets.map((ticket) => {
                  const loggedTotal = ticket.outputs.reduce((sum, entry) => sum + Number(entry.goodQuantity) + Number(entry.scrapQuantity), 0);
                  const targetTotal = Math.max(0, Number(ticket.targetQuantity));
                  const pct = targetTotal > 0 ? Math.min(100, Math.round((loggedTotal / targetTotal) * 100)) : 0;
                  const remaining = Math.max(0, Number((targetTotal - loggedTotal).toFixed(3)));
                  const deadlineIso = ticket.dueDateTime ?? ticket.deliveryDeadline;
                  const countdown = ticket.status !== "COMPLETED" ? formatRemainingCountdown(deadlineIso, nowMs, language, ticket.downtimePausedSeconds ?? 0, ticket.status, ticket.pausedAt) : null;
                  const needsAccept = !ticket.acceptedAt && (ticket.status === "QUEUED" || ticket.status === "ASSIGNED");
                  const canStart = ticket.status === "QUEUED" || ticket.status === "ASSIGNED";
                  const canWait = ticket.status === "QUEUED" || ticket.status === "ASSIGNED" || ticket.status === "WAITING_MATERIALS";
                  return (
                    <tr key={ticket.id}>
                      <td>
                        {canViewOrderDetail ? (
                          <Link className="table-primary-link" to={`/orders/${encodeURIComponent(ticket.orderId)}`}>
                            <strong>{ticket.orderNumber}</strong>
                          </Link>
                        ) : (
                          <strong>{ticket.orderNumber}</strong>
                        )}
                      </td>
                      <td>{ticket.clientName ?? "—"}</td>
                      <td>
                        <strong>{ticket.line.description}</strong>
                        <small>{ticket.floorScope} · {ticket.assignedTo?.fullName ?? text("unassigned")}</small>
                        {ticket.waitingReason && <small className="approval-warning">{text("waitingBadge")}: {ticket.waitingReason}</small>}
                      </td>
                      <td>
                        <StatusBadge label={text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")} />
                        {ticket.urgencyLevel && <small>{text(urgencyLabelKey[ticket.urgencyLevel])}</small>}
                      </td>
                      <td>
                        <strong>{loggedTotal} / {ticket.targetQuantity} {ticket.line.unit}</strong>
                        <small>{remaining > 0 ? `${text("remainingLabel")}: ${remaining}` : `${pct}%`}</small>
                        <div className="ticket-progress-track" aria-hidden="true"><div className="ticket-progress-fill" style={{ width: `${pct}%` }} /></div>
                      </td>
                      <td>
                        {deadlineIso ? (
                          <>
                            <span>{formatDateForUser(deadlineIso, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</span>
                            {countdown && (
                              <small className={countdown.overdue ? "danger-text" : "muted-text"}>
                                {countdown.paused ? text("pausedDowntimeBadge") : `${text("countdownRemainingLabel")}: ${countdown.text}`}
                              </small>
                            )}
                          </>
                        ) : "—"}
                      </td>
                      <td>
                        <StatusBadge label={text(ticketStatusKeys[ticket.status])} tone={ticketBadgeTone(ticket.status)} icon={ticketBadgeIcon(ticket.status)} />
                      </td>
                      <td>
                        <div className="inventory-row-actions">
                          {needsAccept && (
                            <button
                              type="button"
                              className="secondary-button compact-btn"
                              disabled={quickActionMutation.isPending}
                              onClick={() => quickActionMutation.mutate({ ticketId: ticket.id, payload: { action: "accept" } })}
                            >
                              <Check size={13} /> {text(ticket.kind === "SAMPLE" ? "acceptSampleBtn" : "acceptTicketBtn")}
                            </button>
                          )}
                          {canWait && (
                            <button
                              type="button"
                              className="secondary-button compact-btn"
                              disabled={quickActionMutation.isPending}
                              onClick={() => setWaitingTicket(ticket)}
                            >
                              <Clock size={13} /> {text("waitingBtn")}
                            </button>
                          )}
                          {canStart && (
                            <button
                              type="button"
                              className="primary-button compact-btn"
                              disabled={quickActionMutation.isPending}
                              onClick={() => quickActionMutation.mutate({ ticketId: ticket.id, payload: { action: "start" } })}
                            >
                              <Play size={13} /> {ticket.kind === "SAMPLE" ? text("startSampleBtn") : text("startTicket")}
                            </button>
                          )}
                          {ticket.status === "PAUSED" && (
                            <button
                              type="button"
                              className="primary-button compact-btn"
                              disabled={quickActionMutation.isPending}
                              onClick={() => quickActionMutation.mutate({ ticketId: ticket.id, payload: { action: "resume" } })}
                            >
                              <Play size={13} /> {text("resumeTicket")}
                            </button>
                          )}
                          {ticket.status === "IN_PROGRESS" && (
                            <button
                              type="button"
                              className="primary-button compact-btn"
                              onClick={() => openTicketModal(ticket.id)}
                            >
                              <ClipboardList size={13} /> {text("logOutput")}
                            </button>
                          )}
                          <button
                            type="button"
                            className="secondary-button compact-btn"
                            title={text("openDetailsModalBtn")}
                            onClick={() => openTicketModal(ticket.id)}
                          >
                            <Eye size={13} /> {text("openDetailsModalBtn")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : (
        <section className="content-card state-message">{emptyMessage}</section>
      )}

      <TicketWorkspaceModal
        ticketId={modalTicketId}
        language={language}
        initialAction={modalInitialAction}
        onClose={closeTicketModal}
        onSelectTicketId={(nextId) => openTicketModal(nextId)}
      />

      <ActionDrawer
        open={Boolean(waitingTicket)}
        title={text("waitReasonTitle")}
        subtitle={waitingTicket ? `${waitingTicket.orderNumber} · ${waitingTicket.line.description}` : undefined}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setWaitingTicket(null)}
      >
        {waitingTicket && (
          <form
            className="page-stack"
            onSubmit={(e) => {
              e.preventDefault();
              quickActionMutation.mutate({
                ticketId: waitingTicket.id,
                payload: {
                  action: "wait",
                  reasonCode: waitReasonCode,
                  ...(waitNotes.trim() ? { notes: waitNotes.trim() } : {}),
                },
              });
            }}
          >
            <label className="workflow-field">
              <span>{text("pauseCauseLabel")}</span>
              <select
                value={waitReasonCode}
                onChange={(e) => setWaitReasonCode(e.target.value as WaitReasonCode)}
              >
                {waitReasonOptions.map((opt) => (
                  <option key={opt.code} value={opt.code}>{text(opt.key)}</option>
                ))}
              </select>
            </label>
            <label className="workflow-field">
              <span>{text("notes")}{waitReasonCode === "OTHER" ? ` · ${text("required")}` : ` · ${text("optional")}`}</span>
              <textarea
                rows={3}
                maxLength={400}
                required={waitReasonCode === "OTHER"}
                value={waitNotes}
                onChange={(e) => setWaitNotes(e.target.value)}
                placeholder={text("actionNotesPlaceholder")}
              />
            </label>
            <div className="form-actions">
              <button type="button" className="secondary-button" onClick={() => setWaitingTicket(null)}>
                {text("cancel")}
              </button>
              <button type="submit" className="primary-button" disabled={quickActionMutation.isPending}>
                {quickActionMutation.isPending ? text("saving") : text("waitingBtn")}
              </button>
            </div>
          </form>
        )}
      </ActionDrawer>
    </div>
  );
}

export function TicketWorkspaceModal({
  ticketId,
  language,
  initialTab = "work",
  initialAction = null,
  onClose,
  onSelectTicketId,
}: {
  ticketId: string | null;
  language: Language;
  initialTab?: "work" | "history";
  initialAction?: "pause" | "downtime" | "assign" | null;
  onClose: () => void;
  onSelectTicketId?: (nextId: string) => void;
}) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const text = (key: TranslationKey) => translate(language, key);
  const [pauseCause, setPauseCause] = useState<PauseCauseKey>("MACHINERY");
  const [pauseReason, setPauseReason] = useState("");
  const [pauseFormOpen, setPauseFormOpen] = useState(false);
  const [waitDrawerOpen, setWaitDrawerOpen] = useState(false);
  const [waitReasonCode, setWaitReasonCode] = useState<WaitReasonCode>("MATERIAL_NOT_AVAILABLE");
  const [waitNotes, setWaitNotes] = useState("");
  const [downtimeDrawerOpen, setDowntimeDrawerOpen] = useState(false);
  const [downtimeReasonCode, setDowntimeReasonCode] = useState<DowntimeReasonCode>("MACHINE_BREAKDOWN");
  const [downtimeNotes, setDowntimeNotes] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [pauseDraftRestored, setPauseDraftRestored] = useState(false);
  const [pauseLeaveConfirmOpen, setPauseLeaveConfirmOpen] = useState(false);
  const [assignDrawerOpen, setAssignDrawerOpen] = useState(false);
  const [ticketTab, setTicketTab] = useState<"work" | "history">(initialTab);
  const [assigneeId, setAssigneeId] = useState<string | undefined>();
  const [goodQuantity, setGoodQuantity] = useState("0");
  const [scrapQuantity, setScrapQuantity] = useState("0");
  const [defectNotes, setDefectNotes] = useState("");
  const [adjItemId, setAdjItemId] = useState("");
  const [adjLocationId, setAdjLocationId] = useState("");
  const [adjType, setAdjType] = useState<"EXTRA_ISSUE" | "RETURN">("EXTRA_ISSUE");
  const [adjQuantity, setAdjQuantity] = useState("");
  const [adjNotes, setAdjNotes] = useState("");
  const [adjNotice, setAdjNotice] = useState("");
  const [garmentSizes, setGarmentSizes] = useState<Record<SizeKey, string>>({
    S: "0", M: "0", L: "0", XL: "0", "2XL": "0", "3XL": "0",
  });

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setTicketTab(initialTab);
    setGoodQuantity("0");
    setScrapQuantity("0");
    setDefectNotes("");
    setGarmentSizes({ S: "0", M: "0", L: "0", XL: "0", "2XL": "0", "3XL": "0" });
    setPauseFormOpen(initialAction === "pause");
    setDowntimeDrawerOpen(initialAction === "downtime");
    setAssignDrawerOpen(initialAction === "assign");
    setWaitDrawerOpen(false);
  }, [ticketId, initialTab, initialAction]);

  const query = useProductionTicket(ticketId ?? undefined);
  const ticket = query.data?.data;
  const allTicketsQuery = useQuery({
    queryKey: ["production-tickets"],
    queryFn: () => apiClient.request<{ data: ProductionTicket[] }>("/production/tickets"),
    enabled: Boolean(ticketId),
    staleTime: 20_000,
  });
  const activeInProgressTicket = (allTicketsQuery.data?.data ?? []).find((item) => item.status === "IN_PROGRESS") ?? null;

  const outputHistoryPagination = usePagination(ticket?.outputs ?? [], 10, `${ticketId ?? ""}-${ticketTab}`);
  const materialUsagePagination = usePagination(ticket?.materialUsage ?? [], 10, `${ticketId ?? ""}-${ticketTab}`);
  const isManager = user?.role === "FIRST_MANAGER" || user?.role === "SECOND_MANAGER";
  const isFloorLead = user?.role === "PRINT_LEAD" || user?.role === "GARMENT_LEAD";
  const isRestrictedFloorOrDesign = ["PRINT_OPERATOR", "GARMENT_OPERATOR", "DESIGNER"].includes(user?.role ?? "");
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
      queryClient.invalidateQueries({ queryKey: ["production-output-tickets"] }),
      queryClient.invalidateQueries({ queryKey: ["production-countdown-tickets"] }),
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
    mutationFn: (action: "accept" | "wait" | "start" | "pause" | "downtime" | "resume" | "complete") => apiClient.request(
      `/production/tickets/${encodeURIComponent(ticketId!)}/actions`,
      {
        method: "POST",
        body: JSON.stringify(
          action === "pause"
            ? {
                action,
                reason: `[${text(pauseCauseKeys[pauseCause])}] ${pauseReason.trim()}`.slice(0, 500),
              }
            : action === "wait"
              ? {
                  action,
                  reasonCode: waitReasonCode,
                  ...(waitNotes.trim() ? { notes: waitNotes.trim() } : {}),
                }
              : action === "downtime"
                ? {
                    action,
                    reasonCode: downtimeReasonCode,
                    ...(downtimeNotes.trim() ? { notes: downtimeNotes.trim() } : {}),
                  }
                : { action },
        ),
      },
    ),
    onSuccess: async (_data, action) => {
      if (action === "pause") {
        removeActionDraft(user?.id, `ticket-pause:${ticketId}`);
        setPauseDraftRestored(false);
      }
      setPauseReason("");
      setPauseFormOpen(false);
      setWaitDrawerOpen(false);
      setWaitNotes("");
      setDowntimeDrawerOpen(false);
      setDowntimeNotes("");
      const toastKey =
        action === "accept"
          ? "acceptedBadge"
          : action === "wait"
            ? "waitingBadge"
            : action === "start"
              ? "toastTicketStarted"
              : action === "pause" || action === "downtime"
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
          ...(defectNotes.trim() ? { notes: defectNotes.trim() } : {}),
          ...(ticket?.line.itemType === "GARMENT"
            ? { garmentSizes: Object.fromEntries(garmentSizeKeys.map((size) => [size, Number(garmentSizes[size])])) }
            : {}),
        }),
      },
    ),
    onSuccess: async () => {
      setGoodQuantity("0");
      setScrapQuantity("0");
      setDefectNotes("");
      setGarmentSizes({ S: "0", M: "0", L: "0", XL: "0", "2XL": "0", "3XL": "0" });
      showSuccessToast(text("toastOutputSaved"));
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

  const mutationError = assignmentMutation.error ?? actionMutation.error ?? outputMutation.error ?? usageMutation.error;
  const outputTotal = (ticket?.outputs ?? []).reduce(
    (total, output) => total + Number(output.goodQuantity) + Number(output.scrapQuantity),
    0,
  );
  const targetNum = Number(ticket?.targetQuantity ?? 0);
  const remainingQty = Math.max(0, Number((targetNum - outputTotal).toFixed(3)));
  const progressPct = targetNum > 0 ? Math.min(100, Math.round((outputTotal / targetNum) * 100)) : 0;
  const hasMatchedOutput = Boolean(ticket) && Math.abs(targetNum - outputTotal) < 0.0001;
  const canComplete = hasMatchedOutput;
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

  function openPauseDrawer() {
    const saved = loadActionDraft<{ pauseReason: string }>(user?.id, `ticket-pause:${ticketId}`);
    if (saved?.data.pauseReason) {
      setPauseReason(saved.data.pauseReason);
      setPauseDraftRestored(true);
      speakActionAlert(text("incompleteActionRestored"), language);
    } else {
      setPauseReason("");
      setPauseDraftRestored(false);
    }
    setPauseFormOpen(true);
  }

  function requestClosePauseDrawer() {
    if (pauseReason.trim()) {
      setPauseLeaveConfirmOpen(true);
      return;
    }
    setPauseFormOpen(false);
    setPauseDraftRestored(false);
  }

  function savePauseDraftAndClose() {
    if (!ticket) return;
    saveActionDraft<{ pauseReason: string }>(user?.id, {
      id: `ticket-pause:${ticketId}`,
      kind: "TICKET_PAUSE",
      title: `${ticket.orderNumber} · ${text("pauseTicket")}`,
      route: `/floor-in-production?ticketId=${encodeURIComponent(ticketId!)}`,
      suggestionEn: `Reopen Pause on ${ticket.orderNumber} to submit your pause reason.`,
      suggestionAm: `በ${ticket.orderNumber} ላይ የተቀመጠውን የማቆሚያ ምክንያት ለመላክ ይክፈቱ።`,
      data: { pauseReason },
    });
    setPauseLeaveConfirmOpen(false);
    setPauseFormOpen(false);
    setPauseDraftRestored(false);
    showSuccessToast(text("incompleteActionSavedToast"));
    speakActionAlert(text("incompleteActionSavedToast"), language);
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
    <>
      <ActionDrawer
        open={Boolean(ticketId)}
        title={ticket ? `${ticket.orderNumber} · ${ticket.line.description}` : text("ticketDetails")}
        subtitle={
          ticket
            ? `${text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")} · ${ticket.clientName ?? "—"} · ${ticket.assignedTo?.fullName ?? text("unassigned")}`
            : undefined
        }
        closeLabel={text("closeDialogLabel")}
        onClose={onClose}
      >
        {query.isPending ? (
          <p className="state-message">{text("loading")}</p>
        ) : query.error || !ticket ? (
          <div className="state-message state-error" role="alert">
            <p>{getProductionErrorMessage(query.error, text("loadFailed"))}</p>
            <button type="button" className="secondary-button" onClick={() => void query.refetch()}>
              {text("retry")}
            </button>
          </div>
        ) : (
          <div className="page-stack">
            <div className="inventory-row-actions">
              {canAssign && ticket.status !== "COMPLETED" && (
                <button
                  type="button"
                  className="secondary-button compact-btn"
                  onClick={() => setAssignDrawerOpen(true)}
                >
                  <UserCheck size={14} /> {text("assignTicket")}
                </button>
              )}
              {ticket.urgencyLevel && (
                <StatusBadge
                  label={text(urgencyLabelKey[ticket.urgencyLevel])}
                  tone={urgencyBadgeTone(ticket.urgencyLevel)}
                />
              )}
              {ticket.kind === "MASS" && !isRestrictedFloorOrDesign && (
                <StatusBadge
                  label={text(ticket.materialSource === "CUSTOMER_SUPPLIED" ? "materialSourceCustomerSupplied" : "materialSourceCompanyStock")}
                  tone={ticket.materialSource === "CUSTOMER_SUPPLIED" ? "amber" : "slate"}
                />
              )}
              <StatusBadge
                label={text(ticketStatusKeys[ticket.status])}
                tone={ticketBadgeTone(ticket.status)}
                icon={ticketBadgeIcon(ticket.status)}
              />
              {ticket.status !== "COMPLETED" && (() => {
                const countdown = formatRemainingCountdown(
                  ticket.dueDateTime ?? ticket.deliveryDeadline,
                  nowMs,
                  language,
                  ticket.downtimePausedSeconds ?? 0,
                  ticket.status,
                  ticket.pausedAt,
                );
                if (!countdown) return null;
                return (
                  <StatusBadge
                    label={
                      countdown.paused
                        ? text("pausedDowntimeBadge")
                        : countdown.overdue
                          ? countdown.text
                          : `${text("countdownRemainingLabel")}: ${countdown.text}`
                    }
                    tone={countdown.overdue ? "crimson" : "amber"}
                  />
                );
              })()}
            </div>

            {ticket.waitingReason && (
              <BlockerNotice reason={`${text("waitingBadge")}: ${ticket.waitingReason}`} />
            )}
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
                action={
                  activeInProgressTicket && onSelectTicketId ? (
                    <button
                      type="button"
                      className="secondary-button compact-btn"
                      onClick={() => onSelectTicketId(activeInProgressTicket.id)}
                    >
                      {text("openActiveJobBtn")} ({activeInProgressTicket.orderNumber})
                    </button>
                  ) : (
                    <button type="button" className="secondary-button compact-btn" onClick={onClose}>
                      {text("closeDialogLabel")}
                    </button>
                  )
                }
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
                    : !hasMatchedOutput
                      ? text("productionStepLogOutput")
                      : text("productionStepFinish")}
            </strong>
          </div>
          <div className="ticket-hero-actions">
            {!ticket.acceptedAt && (ticket.status === "QUEUED" || ticket.status === "ASSIGNED") && (
              <button className="secondary-button ticket-big-btn" type="button" onClick={() => actionMutation.mutate("accept")} disabled={actionMutation.isPending}>
                <Check size={17} /> {text(ticket.kind === "SAMPLE" ? "acceptSampleBtn" : "acceptTicketBtn")}
              </button>
            )}
            {(ticket.status === "QUEUED" || ticket.status === "ASSIGNED") && (
              <button className="primary-button ticket-big-btn" type="button" onClick={() => actionMutation.mutate("start")} disabled={actionMutation.isPending}>
                <Play size={17} /> {ticket.kind === "SAMPLE" ? text("startSampleBtn") : text("productionStepStart")}
              </button>
            )}
            {(ticket.status === "QUEUED" || ticket.status === "ASSIGNED" || ticket.status === "WAITING_MATERIALS") && (
              <button
                className="secondary-button ticket-big-btn"
                type="button"
                onClick={() => setWaitDrawerOpen(true)}
                disabled={actionMutation.isPending}
              >
                <Clock size={16} /> {text("waitingBtn")}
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
                  onClick={() => setDowntimeDrawerOpen(true)}
                  disabled={actionMutation.isPending}
                >
                  <ShieldAlert size={16} /> {text("reportDowntimeBtn")}
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={openPauseDrawer}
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
          aria-selected={ticketTab === "history"}
          className={`order-section-tab${ticketTab === "history" ? " active" : ""}`}
          onClick={() => setTicketTab("history")}
        >
          {text("historyAndMaterialsTab")} ({ticket.outputs.length})
        </button>
      </div>

      {ticketTab === "work" && (
        <div className="page-stack">
          {ticket.status === "IN_PROGRESS" && !hasMatchedOutput ? (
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
                <label className="workflow-field">
                  <span>{text("defectNotesLabel")} · {text("optional")}</span>
                  <input
                    value={defectNotes}
                    maxLength={400}
                    onChange={(event) => setDefectNotes(event.target.value)}
                    placeholder={text("actionNotesPlaceholder")}
                  />
                </label>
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

      {ticketTab === "history" && (
        <div className="page-stack">
          <section className="content-card production-form-card">
            <h3>{text("jobSpecsTitle")}</h3>
            <dl className="financial-list">
              <div><dt>{text("client")}</dt><dd>{ticket.clientName ?? "—"}</dd></div>
              <div><dt>{text("productionType")}</dt><dd>{text(ticket.kind === "SAMPLE" ? "ticketKindSample" : "ticketKindMass")}</dd></div>
              <div><dt>{text("quantity")}</dt><dd>{ticket.targetQuantity} {ticket.line.unit}</dd></div>
              <div><dt>{text("assignedWorker")}</dt><dd>{ticket.assignedTo?.fullName ?? text("unassigned")}</dd></div>
              {(ticket.dueDateTime ?? ticket.deliveryDeadline) && (
                <div>
                  <dt>{text("dueDate")}</dt>
                  <dd>{formatDateForUser((ticket.dueDateTime ?? ticket.deliveryDeadline)!, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</dd>
                </div>
              )}
              {ticket.line.itemType === "GARMENT" &&
                ticket.line.specification !== null &&
                typeof ticket.line.specification === "object" &&
                !Array.isArray(ticket.line.specification) &&
                "sizeQuantities" in ticket.line.specification ? (
                  <div>
                    <dt>{text("garmentSizeBreakdown")}</dt>
                    <dd>
                      {garmentSizeKeys
                        .map((k) => {
                          const qty = Number((ticket.line.specification as { sizeQuantities?: Record<string, unknown> }).sizeQuantities?.[k] ?? 0);
                          return qty > 0 ? `${k}: ${qty}` : null;
                        })
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </dd>
                  </div>
                ) : null}
            </dl>
          </section>
          <section className="content-card production-form-card">
            <h3>{text("outputHistory")}</h3>
            {ticket.outputs.length ? (
              <>
                <ul className="production-output-list">
                  {outputHistoryPagination.pagedItems.map((output) => (
                    <li key={output.id}>
                      <strong>{text("goodQuantity")}: {output.goodQuantity} · {text("scrapQuantity")}: {output.scrapQuantity}</strong>
                      {output.notes && <small>{output.notes}</small>}
                      <small>{output.reportedBy.fullName} · {formatDateForUser(output.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</small>
                    </li>
                  ))}
                </ul>
                <PaginationBar
                  language={language}
                  page={outputHistoryPagination.page}
                  totalPages={outputHistoryPagination.totalPages}
                  onPageChange={outputHistoryPagination.setPage}
                />
              </>
            ) : <p>{text("noOutput")}</p>}
          </section>

          {!isRestrictedFloorOrDesign &&
            (ticket.kind === "MASS" || ticket.kind === "SAMPLE") &&
            ((ticket.materialUsage?.length ?? 0) > 0 || (canAssign && ["IN_PROGRESS", "PAUSED", "COMPLETED"].includes(ticket.status))) && (
            <section className="content-card production-form-card">
              <h3>{text("materialUsageTitle")}</h3>
              {ticket.materialUsage && ticket.materialUsage.length > 0 && (
                <>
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
                        {materialUsagePagination.pagedItems.map((row) => (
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
                  <PaginationBar
                    language={language}
                    page={materialUsagePagination.page}
                    totalPages={materialUsagePagination.totalPages}
                    onPageChange={materialUsagePagination.setPage}
                  />
                </>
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
          </div>
        )}
      </ActionDrawer>

      <ActionDrawer
        open={Boolean(ticket) && ticket?.status === "IN_PROGRESS" && pauseFormOpen}
        title={text("pauseTicket")}
        subtitle={ticket ? `${ticket.orderNumber} · ${ticket.line.description}` : undefined}
        closeLabel={text("closeDialogLabel")}
        onClose={requestClosePauseDrawer}
      >
        <form
          className="page-stack"
          onSubmit={(event) => {
            event.preventDefault();
            actionMutation.mutate("pause");
          }}
        >
          {pauseDraftRestored && (
            <div className="pending-draft-bar" role="status">
              <span>{text("incompleteActionRestored")}</span>
              <button
                type="button"
                className="secondary-button compact-btn"
                onClick={() => {
                  removeActionDraft(user?.id, `ticket-pause:${ticketId}`);
                  setPauseDraftRestored(false);
                  setPauseReason("");
                }}
              >
                {text("incompleteActionDiscardDraft")}
              </button>
            </div>
          )}
          <label className="workflow-field">
            <span>{text("pauseCauseLabel")} · {text("required")}</span>
            <select value={pauseCause} onChange={(event) => setPauseCause(event.target.value as PauseCauseKey)}>
              {(Object.keys(pauseCauseKeys) as PauseCauseKey[]).map((key) => (
                <option key={key} value={key}>{text(pauseCauseKeys[key])}</option>
              ))}
            </select>
          </label>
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
            <button type="button" className="secondary-button" onClick={requestClosePauseDrawer}>{text("cancel")}</button>
            <button className="primary-button" type="submit" disabled={!pauseReason.trim() || actionMutation.isPending}>
              {actionMutation.isPending ? text("saving") : text("pauseTicket")}
            </button>
          </div>
        </form>
      </ActionDrawer>

      <IncompleteActionDialog
        open={pauseLeaveConfirmOpen}
        language={language}
        actionTitle={text("pauseTicket")}
        suggestion={
          language === "am"
            ? "ሥራውን ለማቆም ምክንያት ያስገቡ ወይም በኋላ ከቀድሞው ወረፋ ለመቀጠል ያስቀምጡ።"
            : "Provide a clear pause reason to hold this job, or save your draft to continue later."
        }
        onContinue={() => setPauseLeaveConfirmOpen(false)}
        onSaveAndLeave={savePauseDraftAndClose}
      />

      <ActionDrawer
        open={Boolean(ticket) && canAssign && assignDrawerOpen}
        title={text("assignTicket")}
        subtitle={ticket ? `${ticket.orderNumber} · ${ticket.line.description}` : undefined}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setAssignDrawerOpen(false)}
      >
        {ticket && (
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
        )}
      </ActionDrawer>

      <ActionDrawer
        open={Boolean(ticket) && waitDrawerOpen}
        title={text("waitReasonTitle")}
        subtitle={ticket ? `${ticket.orderNumber} · ${ticket.line.description}` : undefined}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setWaitDrawerOpen(false)}
      >
        <form
          className="page-stack"
          onSubmit={(event) => {
            event.preventDefault();
            actionMutation.mutate("wait");
          }}
        >
          <label className="workflow-field">
            <span>{text("pauseCauseLabel")}</span>
            <select
              value={waitReasonCode}
              onChange={(event) => setWaitReasonCode(event.target.value as WaitReasonCode)}
            >
              {waitReasonOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>{text(opt.key)}</option>
              ))}
            </select>
          </label>
          <label className="workflow-field">
            <span>{text("notes")}{waitReasonCode === "OTHER" ? ` · ${text("required")}` : ` · ${text("optional")}`}</span>
            <textarea
              rows={3}
              maxLength={400}
              required={waitReasonCode === "OTHER"}
              value={waitNotes}
              onChange={(event) => setWaitNotes(event.target.value)}
              placeholder={text("actionNotesPlaceholder")}
            />
          </label>
          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={() => setWaitDrawerOpen(false)}>{text("cancel")}</button>
            <button className="primary-button" type="submit" disabled={actionMutation.isPending}>
              {actionMutation.isPending ? text("saving") : text("waitingBtn")}
            </button>
          </div>
        </form>
      </ActionDrawer>

      <ActionDrawer
        open={Boolean(ticket) && downtimeDrawerOpen}
        title={text("downtimeTitle")}
        subtitle={ticket ? `${ticket.orderNumber} · ${ticket.line.description}` : undefined}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setDowntimeDrawerOpen(false)}
      >
        <form
          className="page-stack"
          onSubmit={(event) => {
            event.preventDefault();
            actionMutation.mutate("downtime");
          }}
        >
          <label className="workflow-field">
            <span>{text("pauseCauseLabel")}</span>
            <select
              value={downtimeReasonCode}
              onChange={(event) => setDowntimeReasonCode(event.target.value as DowntimeReasonCode)}
            >
              {downtimeReasonOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>{text(opt.key)}</option>
              ))}
            </select>
          </label>
          <label className="workflow-field">
            <span>{text("notes")}{downtimeReasonCode === "OTHER" ? ` · ${text("required")}` : ` · ${text("optional")}`}</span>
            <textarea
              rows={3}
              maxLength={400}
              required={downtimeReasonCode === "OTHER"}
              value={downtimeNotes}
              onChange={(event) => setDowntimeNotes(event.target.value)}
              placeholder={text("actionNotesPlaceholder")}
            />
          </label>
          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={() => setDowntimeDrawerOpen(false)}>{text("cancel")}</button>
            <button className="primary-button" type="submit" disabled={actionMutation.isPending}>
              {actionMutation.isPending ? text("saving") : text("reportDowntimeBtn")}
            </button>
          </div>
        </form>
      </ActionDrawer>
    </>
  );
}


export function OutputLoggerPage({ language }: { language: Language }) {
  const { user } = useSession();
  const [modalTicketId, setModalTicketId] = useState<string | null>(null);
  const text = (key: TranslationKey) => translate(language, key);
  const query = useQuery({
    queryKey: ["production-tickets"],
    queryFn: () => apiClient.request<{ data: ProductionTicket[] }>("/production/tickets"),
    refetchInterval: 30_000,
  });
  const allTickets = query.data?.data ?? [];
  const defectTickets = allTickets.filter((ticket) => {
    const scrap = ticket.outputs.reduce((sum, entry) => sum + Number(entry.scrapQuantity), 0);
    return scrap > 0 || ticket.status === "IN_PROGRESS" || ticket.status === "PAUSED";
  });
  const { page, setPage, totalPages, pagedItems: pagedTickets } = usePagination(defectTickets, 10);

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
        title={text("defectReportsNav")}
        subtitle={text("productionTicketsDescription")}
      />
      {pagedTickets.length ? (
        <>
          <div className="table-scroll">
            <table className="data-table production-queue-table">
              <thead><tr>
                <th>{text("orderNumber")}</th>
                <th>{text("client")}</th>
                <th>{text("workDescription")}</th>
                <th>{text("goodQuantity")}</th>
                <th>{text("scrapQuantity")}</th>
                <th>{text("defectNotesLabel")}</th>
                <th>{text("status")}</th>
                <th>{text("actions")}</th>
              </tr></thead>
              <tbody>
                {pagedTickets.map((ticket) => {
                  const goodTotal = ticket.outputs.reduce((sum, entry) => sum + Number(entry.goodQuantity), 0);
                  const scrapTotal = ticket.outputs.reduce((sum, entry) => sum + Number(entry.scrapQuantity), 0);
                  const latestOutput = ticket.outputs.length ? ticket.outputs[ticket.outputs.length - 1] : null;
                  const latestNote = [...ticket.outputs].reverse().find((entry) => entry.notes)?.notes;
                  return (
                    <tr key={ticket.id}>
                      <td><strong>{ticket.orderNumber}</strong></td>
                      <td>{ticket.clientName ?? "—"}</td>
                      <td>
                        <strong>{ticket.line.description}</strong>
                        <small>{ticket.assignedTo?.fullName ?? text("unassigned")}</small>
                      </td>
                      <td><strong>{goodTotal}</strong> {ticket.line.unit}</td>
                      <td>
                        <strong className={scrapTotal > 0 ? "danger-text" : undefined}>{scrapTotal}</strong> {ticket.line.unit}
                      </td>
                      <td>{latestNote ?? formatDateForUser(latestOutput?.createdAt ?? ticket.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "date")}</td>
                      <td>
                        <StatusBadge label={text(ticketStatusKeys[ticket.status])} tone={ticketBadgeTone(ticket.status)} icon={ticketBadgeIcon(ticket.status)} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="primary-button compact-btn"
                          onClick={() => setModalTicketId(ticket.id)}
                        >
                          <ClipboardList size={14} /> {text("logOutput")}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : <section className="content-card state-message">{text("noDefectReports")}</section>}

      <TicketWorkspaceModal
        ticketId={modalTicketId}
        language={language}
        initialTab="work"
        onClose={() => setModalTicketId(null)}
        onSelectTicketId={(nextId) => setModalTicketId(nextId)}
      />
    </div>
  );
}
