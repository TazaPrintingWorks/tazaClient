import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BellRing, CheckCheck, Clock, Play, Volume2 } from "lucide-react";
import { ApiError, apiClient, type UserNotification } from "../../lib/api";
import { formatDateForUser, type CalendarPreference } from "../../lib/dateFormat";
import { translate, type Language, type TranslationKey } from "../../lib/translations";
import { showSuccessToast } from "./ToastProvider";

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

function normalizePath(path: string | null | undefined): string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) return "/alerts";
  const basePath = path.split("?")[0] || "/alerts";
  const ticketMatch = /^\/floor-tickets\/([^/]+)$/.exec(basePath);
  if (ticketMatch) {
    return `/floor-tickets?ticketId=${encodeURIComponent(ticketMatch[1])}`;
  }
  return basePath;
}

export function ActionAlertOverlay({
  alerts,
  language,
  calendarMode,
  markingAllRead,
  onOpenAlert,
  onResolveAlert,
  onMarkAllRead,
  onReplayAudio,
}: {
  alerts: UserNotification[];
  language: Language;
  calendarMode: CalendarPreference;
  markingAllRead: boolean;
  onOpenAlert: (alert: UserNotification, targetPath: string) => void;
  onResolveAlert?: (alert: UserNotification) => void;
  onMarkAllRead: () => void;
  onReplayAudio: (alert: UserNotification) => void;
}) {
  const queryClient = useQueryClient();
  const [waitingAlertId, setWaitingAlertId] = useState<string | null>(null);
  const [waitReasonCode, setWaitReasonCode] = useState<WaitReasonCode>("MATERIAL_NOT_AVAILABLE");
  const [waitNotes, setWaitNotes] = useState("");
  const [waitError, setWaitError] = useState<string | null>(null);

  const waitMutation = useMutation({
    mutationFn: ({ ticketId, reasonCode, notes }: { ticketId: string; reasonCode: WaitReasonCode; notes?: string }) =>
      apiClient.request(`/production/tickets/${encodeURIComponent(ticketId)}/actions`, {
        method: "POST",
        body: JSON.stringify({ action: "wait", reasonCode, ...(notes ? { notes } : {}) }),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["production-tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["production-countdown-tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });

  if (alerts.length === 0) return null;

  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const newestAlert = alerts[0]!;

  async function submitWait(event: FormEvent, alert: UserNotification) {
    event.preventDefault();
    if (!alert.entityId) return;
    if (waitReasonCode === "OTHER" && !waitNotes.trim()) {
      setWaitError(text("waitReasonOther"));
      return;
    }
    setWaitError(null);
    try {
      await waitMutation.mutateAsync({
        ticketId: alert.entityId,
        reasonCode: waitReasonCode,
        ...(waitNotes.trim() ? { notes: waitNotes.trim() } : {}),
      });
      setWaitingAlertId(null);
      setWaitNotes("");
      showSuccessToast(text("waitingBadge"));
      onResolveAlert?.(alert);
    } catch (error) {
      setWaitError(error instanceof ApiError ? error.message : text("saveFailed"));
    }
  }

  return (
    <div
      className="ui-drawer-backdrop ui-confirm-backdrop action-alert-backdrop-layer"
      role="presentation"
    >
      <section
        className="ui-confirm-card action-alert-confirm-card"
        role="alertdialog"
        aria-modal="false"
        aria-labelledby="action-alert-title"
      >
        <header className="ui-drawer-header">
          <div className="ui-confirm-title action-alert-title-icon">
            <BellRing size={18} aria-hidden="true" />
            <h3 id="action-alert-title">
              {text("unreadNotificationsTitle")} ({alerts.length})
            </h3>
          </div>
          <button
            type="button"
            className="secondary-button compact-btn"
            onClick={() => onReplayAudio(newestAlert)}
            title={text("actionAlertSpeakBtn")}
            aria-label={text("actionAlertSpeakBtn")}
          >
            <Volume2 size={15} aria-hidden="true" />
            <span>{text("actionAlertSpeakBtn")}</span>
          </button>
        </header>

        <div className="action-alert-card-body">
          <ul className="action-alert-list">
            {alerts.map((alert) => {
              const title = language === "am" ? alert.titleAm : alert.titleEn;
              const message = language === "am" ? alert.messageAm : alert.messageEn;
              const isProductionDispatch =
                alert.type === "PRODUCTION_TICKET_ASSIGNED" &&
                alert.entityType === "PRODUCTION_TICKET" &&
                Boolean(alert.entityId);
              const isInvoiceReminder =
                alert.type === "INVOICE_DUE_SOON_REMINDER" ||
                alert.type === "INVOICE_OVERDUE_REMINDER";
              const targetPath = isProductionDispatch
                ? `/floor-tickets?ticketId=${encodeURIComponent(alert.entityId!)}`
                : normalizePath(alert.link);
              const showWaitForm = waitingAlertId === alert.id;

              return (
                <li
                  className={`action-alert-item${isInvoiceReminder ? " action-alert-item-urgent" : ""}`}
                  key={alert.id}
                >
                  <div className="action-alert-item-main">
                    <div className="action-alert-item-copy">
                      <strong>{title}</strong>
                      <p>{message}</p>
                      <small>
                        {formatDateForUser(alert.createdAt, language, calendarMode, "dateTime")}
                      </small>
                    </div>
                    <div className="action-alert-item-actions">
                      {isProductionDispatch && (
                        <>
                          <button
                            type="button"
                            className="primary-button compact-btn"
                            disabled={markingAllRead || waitMutation.isPending}
                            onClick={() => onOpenAlert(alert, targetPath)}
                          >
                            <Play size={14} aria-hidden="true" />
                            <span>{text("openNotificationBtn")}</span>
                          </button>
                          <button
                            type="button"
                            className="secondary-button compact-btn"
                            disabled={markingAllRead || waitMutation.isPending}
                            onClick={() => {
                              setWaitError(null);
                              setWaitingAlertId((curr) => (curr === alert.id ? null : alert.id));
                            }}
                          >
                            <Clock size={14} aria-hidden="true" />
                            <span>{text("waitingBtn")}</span>
                          </button>
                        </>
                      )}
                      {!isProductionDispatch && (
                        <button
                          type="button"
                          className={`${isInvoiceReminder ? "primary-button" : "secondary-button"} compact-btn`}
                          disabled={markingAllRead}
                          onClick={() => onOpenAlert(alert, targetPath)}
                        >
                          <span>
                            {isInvoiceReminder ? text("openBillingBtn") : text("openNotificationBtn")}
                          </span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                  {isProductionDispatch && showWaitForm && (
                    <form className="action-alert-wait-form" onSubmit={(e) => void submitWait(e, alert)}>
                      <label className="workflow-field">
                        <span>{text("waitReasonTitle")}</span>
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
                        <input
                          value={waitNotes}
                          onChange={(e) => setWaitNotes(e.target.value)}
                          maxLength={400}
                          required={waitReasonCode === "OTHER"}
                          placeholder={text("actionNotesPlaceholder")}
                        />
                      </label>
                      {waitError && <p className="inline-error" role="alert">{waitError}</p>}
                      <div className="form-actions">
                        <button
                          type="button"
                          className="secondary-button compact-btn"
                          onClick={() => setWaitingAlertId(null)}
                        >
                          {text("cancel")}
                        </button>
                        <button
                          type="submit"
                          className="primary-button compact-btn"
                          disabled={waitMutation.isPending}
                        >
                          {waitMutation.isPending ? text("saving") : text("waitingBtn")}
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
          <button
            type="button"
            className="primary-button"
            disabled={markingAllRead}
            onClick={onMarkAllRead}
          >
            <CheckCheck size={15} aria-hidden="true" />
            <span>{text("markAllRead")}</span>
          </button>
        </footer>
      </section>
    </div>
  );
}
