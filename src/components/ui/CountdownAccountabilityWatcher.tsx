import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Clock3 } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ApiError, apiClient } from "../../lib/api";
import { playActionAlertSound, speakActionAlert } from "../../lib/alertAudio";
import { translate, type Language, type TranslationKey } from "../../lib/translations";
import { showSuccessToast } from "./ToastProvider";

interface OverdueLogSummary {
  id: string;
  stage: "NOT_STARTED" | "NOT_COMPLETED";
  reasonCode: string;
  reasonNotes: string;
  createdAt: string;
}

interface CountdownTicket {
  id: string;
  orderNumber: string;
  status: string;
  kind: "SAMPLE" | "MASS";
  urgencyLevel?: "LOW" | "MEDIUM" | "HIGH" | "EMERGENCY" | null;
  deliveryDeadline?: string | null;
  dueDateTime?: string | null;
  startedAt?: string | null;
  pausedAt?: string | null;
  downtimePausedSeconds?: number;
  line: { description: string };
  overdueLogs?: OverdueLogSummary[];
}

type OverdueReasonCode =
  | "MATERIAL_WAIT"
  | "MACHINE_OCCUPIED"
  | "POWER_OUTAGE"
  | "EQUIPMENT_FAULT"
  | "COMPLEXITY"
  | "OTHER";

const overdueReasonOptions: Array<{ code: OverdueReasonCode; key: TranslationKey }> = [
  { code: "MATERIAL_WAIT", key: "overdueCodeMaterialWait" },
  { code: "MACHINE_OCCUPIED", key: "overdueCodeMachineOccupied" },
  { code: "POWER_OUTAGE", key: "overdueCodePowerOutage" },
  { code: "EQUIPMENT_FAULT", key: "overdueCodeEquipmentFault" },
  { code: "COMPLEXITY", key: "overdueCodeComplexity" },
  { code: "OTHER", key: "overdueCodeOther" },
];

const CHECK_INTERVAL_MS = 30 * 60 * 1000;

export function formatRemainingCountdown(
  deadlineIso: string | null | undefined,
  nowMs: number,
  language: Language,
  downtimePausedSeconds = 0,
  status?: string,
  pausedAtIso?: string | null,
): { text: string; overdue: boolean; paused: boolean } | null {
  if (!deadlineIso) return null;
  const baseTargetMs = new Date(deadlineIso).getTime();
  if (Number.isNaN(baseTargetMs)) return null;

  const isPaused = status === "PAUSED";
  const activePauseExtraMs =
    isPaused && pausedAtIso && !Number.isNaN(new Date(pausedAtIso).getTime())
      ? Math.max(0, nowMs - new Date(pausedAtIso).getTime())
      : 0;

  const adjustedTargetMs =
    baseTargetMs + Math.max(0, downtimePausedSeconds) * 1000 + activePauseExtraMs;
  const diffMs = adjustedTargetMs - nowMs;

  if (diffMs <= 0) {
    return {
      text: translate(language, "overdueBadgeLabel"),
      overdue: true,
      paused: isPaused,
    };
  }
  const totalMins = Math.floor(diffMs / 60_000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  const formatted = days > 0 ? `${days}d ${hours}h` : `${hours}h ${mins}m`;
  return { text: formatted, overdue: false, paused: isPaused };
}

export function CountdownAccountabilityWatcher({
  language,
  onNavigate,
}: {
  language: Language;
  onNavigate: (path: string) => void;
}) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [modalOpen, setModalOpen] = useState(false);
  const [reasonCodes, setReasonCodes] = useState<Record<string, OverdueReasonCode>>({});
  const [reasonNotes, setReasonNotes] = useState<Record<string, string>>({});
  const [submittedIds, setSubmittedIds] = useState<Set<string>>(() => new Set());
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const isFloorRole =
    user?.role === "PRINT_LEAD" ||
    user?.role === "PRINT_OPERATOR" ||
    user?.role === "GARMENT_LEAD" ||
    user?.role === "GARMENT_OPERATOR";

  const ticketsQuery = useQuery({
    queryKey: ["production-countdown-tickets", user?.id],
    queryFn: () => apiClient.request<{ data: CountdownTicket[] }>("/production/tickets"),
    enabled: Boolean(isFloorRole && user?.permissions.includes("production:read")),
    refetchInterval: 60_000,
  });

  const overdueMutation = useMutation({
    mutationFn: ({
      ticketId,
      stage,
      reasonCode,
      notes,
    }: {
      ticketId: string;
      stage: "NOT_STARTED" | "NOT_COMPLETED";
      reasonCode: OverdueReasonCode;
      notes?: string;
    }) =>
      apiClient.request(`/production/tickets/${encodeURIComponent(ticketId)}/overdue-reason`, {
        method: "POST",
        body: JSON.stringify({ stage, reasonCode, ...(notes ? { reasonNotes: notes } : {}) }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["production-countdown-tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["production-tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      ]);
    },
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const trackedTickets = (ticketsQuery.data?.data ?? []).filter(
    (ticket) =>
      ticket.status !== "COMPLETED" &&
      Boolean(ticket.dueDateTime ?? ticket.deliveryDeadline),
  );

  const overdueUnacknowledged = trackedTickets.filter((ticket) => {
    const deadlineIso = ticket.dueDateTime ?? ticket.deliveryDeadline;
    const status = formatRemainingCountdown(
      deadlineIso,
      nowMs,
      language,
      ticket.downtimePausedSeconds ?? 0,
      ticket.status,
      ticket.pausedAt,
    );
    if (!status?.overdue) return false;
    if (submittedIds.has(ticket.id)) return false;
    const dueMs = deadlineIso ? new Date(deadlineIso).getTime() : 0;
    const hasRecentLog = (ticket.overdueLogs ?? []).some(
      (log) => new Date(log.createdAt).getTime() >= dueMs - 60_000,
    );
    return !hasRecentLog;
  });

  useEffect(() => {
    if (!isFloorRole || trackedTickets.length === 0) return;
    const lastCheckStorageKey = `taza_last_30m_countdown_check:${user?.id ?? "unknown"}`;
    if (overdueUnacknowledged.length > 0) {
      setModalOpen(true);
    }
    const evaluateCheck = () => {
      const now = Date.now();
      const lastRaw = window.sessionStorage.getItem(lastCheckStorageKey);
      const lastMs = lastRaw ? Number(lastRaw) : 0;
      const shouldNotify =
        overdueUnacknowledged.length > 0 && now - lastMs >= 5 * 60_000
          ? true
          : now - lastMs >= CHECK_INTERVAL_MS;
      if (shouldNotify) {
        window.sessionStorage.setItem(lastCheckStorageKey, String(now));
        setModalOpen(true);
        const textKey =
          overdueUnacknowledged.length > 0
            ? "countdownAlertOverdueDesc"
            : "countdownAlertActiveDesc";
        playActionAlertSound();
        speakActionAlert(
          `${translate(language, "countdownAlertTitle")}. ${translate(language, textKey)}`,
          language,
        );
      }
    };
    evaluateCheck();
    const timer = window.setInterval(evaluateCheck, 60_000);
    return () => window.clearInterval(timer);
  }, [isFloorRole, trackedTickets.length, overdueUnacknowledged.length, language, user?.id]);

  if ((!modalOpen && overdueUnacknowledged.length === 0) || trackedTickets.length === 0) {
    return null;
  }

  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const hasBlockingOverdue = overdueUnacknowledged.length > 0;

  async function submitOverdueReason(event: FormEvent, ticket: CountdownTicket) {
    event.preventDefault();
    const code = reasonCodes[ticket.id] ?? "MATERIAL_WAIT";
    const notes = (reasonNotes[ticket.id] ?? "").trim();
    if (code === "OTHER" && !notes) {
      setFormErrors((prev) => ({ ...prev, [ticket.id]: text("overdueSubmitRequiredHint") }));
      return;
    }
    setFormErrors((prev) => {
      const copy = { ...prev };
      delete copy[ticket.id];
      return copy;
    });
    const stage: "NOT_STARTED" | "NOT_COMPLETED" =
      !ticket.startedAt && ticket.status !== "IN_PROGRESS" ? "NOT_STARTED" : "NOT_COMPLETED";
    try {
      await overdueMutation.mutateAsync({
        ticketId: ticket.id,
        stage,
        reasonCode: code,
        ...(notes ? { notes } : {}),
      });
      setSubmittedIds((prev) => new Set(prev).add(ticket.id));
      showSuccessToast(text("overdueReasonSubmittedToast"));
    } catch (error) {
      setFormErrors((prev) => ({
        ...prev,
        [ticket.id]: error instanceof ApiError ? error.message : text("saveFailed"),
      }));
    }
  }

  return (
    <div className={`ui-drawer-backdrop ui-confirm-backdrop action-alert-backdrop-layer${hasBlockingOverdue ? " countdown-accountability-blocking" : ""}`} role="presentation">
      <section
        className="ui-confirm-card action-alert-confirm-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="countdown-modal-title"
      >
        <header className="ui-drawer-header">
          <div className={`ui-confirm-title${hasBlockingOverdue ? "" : " action-alert-title-icon"}`}>
            {hasBlockingOverdue ? <AlertTriangle size={18} aria-hidden="true" /> : <Clock3 size={18} aria-hidden="true" />}
            <h3 id="countdown-modal-title">{text("countdownAlertTitle")}</h3>
          </div>
        </header>
        <div className="action-alert-card-body page-stack" style={{ gap: "10px" }}>
          <p style={{ margin: 0, fontSize: "0.84rem" }}>
            {hasBlockingOverdue ? text("countdownAlertOverdueDesc") : text("countdownAlertActiveDesc")}
          </p>
          <ul className="action-alert-list">
            {trackedTickets.slice(0, 8).map((ticket) => {
              const deadlineIso = ticket.dueDateTime ?? ticket.deliveryDeadline;
              const countdown = formatRemainingCountdown(
                deadlineIso,
                nowMs,
                language,
                ticket.downtimePausedSeconds ?? 0,
                ticket.status,
                ticket.pausedAt,
              );
              const needsOverdueForm = overdueUnacknowledged.some((entry) => entry.id === ticket.id);
              const questionText =
                !ticket.startedAt && ticket.status !== "IN_PROGRESS"
                  ? text("overdueNotStartedQuestion")
                  : text("overdueNotCompletedQuestion");
              const selectedCode = reasonCodes[ticket.id] ?? "MATERIAL_WAIT";
              const errorMsg = formErrors[ticket.id];

              return (
                <li
                  className={`action-alert-item${countdown?.overdue ? " action-alert-item-urgent" : ""}`}
                  key={ticket.id}
                >
                  <div className="action-alert-item-main">
                    <div className="action-alert-item-copy">
                      <strong>
                        {ticket.orderNumber} · {ticket.line.description}
                        {ticket.urgencyLevel ? ` (${ticket.urgencyLevel})` : ""}
                      </strong>
                      <small className={countdown?.overdue ? "danger-text" : ""}>
                        {countdown?.paused
                          ? text("pausedDowntimeBadge")
                          : `${text("countdownRemainingLabel")}: ${countdown?.text ?? "—"}`}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="secondary-button compact-btn"
                      onClick={() => {
                        if (!hasBlockingOverdue) setModalOpen(false);
                        onNavigate(`/floor-tickets?ticketId=${encodeURIComponent(ticket.id)}`);
                      }}
                    >
                      <span>{text("openNotificationBtn")}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  {needsOverdueForm && (
                    <form
                      className="action-alert-wait-form"
                      onSubmit={(e) => void submitOverdueReason(e, ticket)}
                    >
                      <strong className="danger-text" style={{ fontSize: "0.82rem" }}>
                        {questionText}
                      </strong>
                      <label className="workflow-field">
                        <span>{text("overdueRootCauseLabel")}</span>
                        <select
                          value={selectedCode}
                          onChange={(e) =>
                            setReasonCodes((prev) => ({
                              ...prev,
                              [ticket.id]: e.target.value as OverdueReasonCode,
                            }))
                          }
                        >
                          {overdueReasonOptions.map((opt) => (
                            <option key={opt.code} value={opt.code}>{text(opt.key)}</option>
                          ))}
                        </select>
                      </label>
                      <label className="workflow-field">
                        <span>
                          {text("notes")}
                          {selectedCode === "OTHER" ? ` · ${text("required")}` : ` · ${text("optional")}`}
                        </span>
                        <textarea
                          rows={2}
                          maxLength={1000}
                          required={selectedCode === "OTHER"}
                          value={reasonNotes[ticket.id] ?? ""}
                          onChange={(e) =>
                            setReasonNotes((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                          }
                          placeholder={text("overdueSubmitRequiredHint")}
                        />
                      </label>
                      {errorMsg && <p className="inline-error" role="alert">{errorMsg}</p>}
                      <div className="form-actions">
                        <button
                          type="submit"
                          className="primary-button compact-btn"
                          disabled={overdueMutation.isPending}
                        >
                          {overdueMutation.isPending ? text("saving") : text("overdueSubmitBtn")}
                        </button>
                      </div>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
        <footer className="ui-confirm-actions">
          {hasBlockingOverdue ? (
            <small className="danger-text">{text("overdueSubmitRequiredHint")}</small>
          ) : (
            <button type="button" className="primary-button" onClick={() => setModalOpen(false)}>
              {text("closeDialog")}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
