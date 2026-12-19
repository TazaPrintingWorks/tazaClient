import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, AlertTriangle, Edit3, Eye, RefreshCw, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useSession } from "../../auth/SessionContext";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import {
  ApiError,
  apiClient,
  type AssignableDesigner,
  type OrderWorkflowAction,
  type OrderWorkflowSnapshot,
} from "../../lib/api";
import { formatDateForUser } from "../../lib/dateFormat";
import { translate, type Language, type TranslationKey } from "../../lib/translations";

export type OrderModalMode = "view" | "edit" | "update" | "cancel" | null;

interface OrderDetailLine {
  id: string;
  itemType: string;
  description: string;
  quantity: string;
  unit: string;
  unitPrice?: string;
  subtotalAmount?: string;
  vatAmount?: string;
  withholdingTaxAmount?: string;
  specification?: unknown;
}

interface OrderDetailData {
  data: {
    id: string;
    orderNumber: string;
    title?: string | null;
    priority?: "NORMAL" | "HIGH" | "URGENT";
    requiresDesign?: boolean;
    sampleRequired?: boolean;
    category: "PRINTING" | "GARMENT" | "MULTI_ITEM";
    status: string;
    paymentTerms?: "FULL_UPFRONT" | "DEPOSIT" | "ON_DELIVERY" | "CREDIT";
    depositGate?: "BEFORE_DESIGN" | "BEFORE_PRODUCTION";
    deliveryDeadline: string | null;
    createdAt: string;
    totalAmount?: string;
    paymentStatus?: string;
    client: { id: string; name: string };
    designer?: { id: string; fullName: string } | null;
    lines: OrderDetailLine[];
  };
  workflow: OrderWorkflowSnapshot;
}

const approvalChannels = ["TELEGRAM", "WHATSAPP", "FLASH_DRIVE", "PHYSICAL_HANDOVER", "EMAIL"] as const;
const approvalDecisions = ["APPROVED", "CHANGES_REQUESTED", "REJECTED"] as const;

const actionTranslationKeys: Record<OrderWorkflowAction, TranslationKey> = {
  mark_quoted: "actionMarkQuoted",
  request_deposit: "actionRequestDeposit",
  queue_design: "actionQueueDesign",
  assign_designer: "actionAssignDesigner",
  claim_design: "actionClaimDesign",
  start_design: "actionStartDesign",
  request_design_approval: "actionRequestDesignApproval",
  record_design_decision: "actionRecordDesignDecision",
  start_sample_production: "actionStartSampleProduction",
  request_sample_approval: "actionRequestSampleApproval",
  record_sample_decision: "actionRecordSampleDecision",
  prepare_mass_tickets: "actionPrepareMassTickets",
  skip_sample: "actionSkipSample",
  hold: "actionPlaceOnHold",
  resume: "actionResumeOrder",
  cancel: "actionCancelOrder",
};

export function OrderRowModals({
  orderId,
  mode,
  language,
  statusLabelKeys,
  onClose,
}: {
  orderId: string | null;
  mode: OrderModalMode;
  language: Language;
  statusLabelKeys: Record<string, TranslationKey>;
  onClose: () => void;
}) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const text = (key: TranslationKey) => translate(language, key);
  const canReadFinancial = user?.permissions.includes("orders:read:financial") ?? false;

  const detailQuery = useQuery({
    queryKey: ["order-modal-detail", orderId],
    queryFn: () => apiClient.request<OrderDetailData>(`/orders/${encodeURIComponent(orderId!)}`),
    enabled: Boolean(orderId && mode),
  });

  const order = detailQuery.data?.data;
  const workflow = detailQuery.data?.workflow;

  // Edit draft state
  const [editTitle, setEditTitle] = useState("");
  const [editPriority, setEditPriority] = useState<"NORMAL" | "HIGH" | "URGENT">("NORMAL");
  const [editDeadline, setEditDeadline] = useState("");
  const [editRequiresDesign, setEditRequiresDesign] = useState(true);
  const [editSampleRequired, setEditSampleRequired] = useState(true);

  // Update workflow state
  const [selectedAction, setSelectedAction] = useState<OrderWorkflowAction | "">("");
  const [actionNotes, setActionNotes] = useState("");
  const [selectedDesignerId, setSelectedDesignerId] = useState("");
  const [approvalChannel, setApprovalChannel] = useState("");
  const [approvalDecision, setApprovalDecision] = useState("");
  const [returnToDesignQueue, setReturnToDesignQueue] = useState(true);
  const [massQty, setMassQty] = useState("");
  const [massDueDateTime, setMassDueDateTime] = useState("");
  const [massUrgency, setMassUrgency] = useState<"LOW" | "MEDIUM" | "HIGH" | "EMERGENCY">("MEDIUM");
  const [massMaterialSource, setMassMaterialSource] = useState<"COMPANY_STOCK" | "CUSTOMER_SUPPLIED">("COMPANY_STOCK");

  // Cancel order state
  const [cancelNotes, setCancelNotes] = useState("");

  useEffect(() => {
    if (!order) return;
    setEditTitle(order.title ?? "");
    setEditPriority(order.priority ?? "NORMAL");
    setEditDeadline(order.deliveryDeadline ? order.deliveryDeadline.slice(0, 10) : "");
    setEditRequiresDesign(order.requiresDesign !== false);
    setEditSampleRequired(order.sampleRequired !== false);
  }, [order]);

  useEffect(() => {
    setSelectedAction("");
    setActionNotes("");
    setSelectedDesignerId("");
    setApprovalChannel("");
    setApprovalDecision("");
    setReturnToDesignQueue(true);
    setMassQty(order?.lines[0]?.quantity ?? "");
    setMassDueDateTime(
      order?.deliveryDeadline
        ? new Date(order.deliveryDeadline).toISOString().slice(0, 16)
        : "",
    );
    setMassUrgency("MEDIUM");
    setMassMaterialSource("COMPANY_STOCK");
    setCancelNotes("");
  }, [orderId, mode, order?.deliveryDeadline, order?.lines]);

  const designersQuery = useQuery({
    queryKey: ["order-modal-designers"],
    queryFn: () => apiClient.request<{ data: AssignableDesigner[] }>("/orders/designers"),
    enabled: Boolean(
      mode === "update" &&
        workflow?.availableActions.some((item) => item.action === "assign_designer"),
    ),
  });

  async function refreshAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["orders"] }),
      queryClient.invalidateQueries({ queryKey: ["order", orderId] }),
      queryClient.invalidateQueries({ queryKey: ["order-modal-detail", orderId] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["design-queue"] }),
      queryClient.invalidateQueries({ queryKey: ["production-tickets"] }),
    ]);
  }

  const editMutation = useMutation({
    mutationFn: () => {
      if (!order) throw new Error("Missing order");
      return apiClient.request(`/orders/${encodeURIComponent(order.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editTitle.trim() || null,
          priority: editPriority,
          requiresDesign: editRequiresDesign,
          sampleRequired: editSampleRequired,
          category: order.category,
          paymentTerms: order.paymentTerms ?? "FULL_UPFRONT",
          depositGate: order.depositGate ?? "BEFORE_PRODUCTION",
          deliveryDeadline: editDeadline ? `${editDeadline}T00:00:00.000Z` : null,
          lines: order.lines.map((line) => ({
            itemType: line.itemType,
            description: line.description,
            quantity: line.quantity,
            unit: line.unit,
            unitPrice: line.unitPrice ?? "0.00",
            subtotalAmount: line.subtotalAmount ?? "0.00",
            vatAmount: line.vatAmount ?? "0.00",
            withholdingTaxAmount: line.withholdingTaxAmount ?? "0.00",
            specification: line.specification ?? { type: "PRINT", width: "1", height: "1", dimensionUnit: "M", substrate: "Standard" },
          })),
        }),
      });
    },
    onSuccess: async () => {
      showSuccessToast(text("toastWorkflowUpdated"));
      await refreshAll();
      onClose();
    },
  });

  const actionMutation = useMutation({
    mutationFn: (payload: { action: OrderWorkflowAction; body: Record<string, unknown> }) =>
      apiClient.request(
        `/orders/${encodeURIComponent(orderId!)}/actions/${payload.action}`,
        { method: "POST", body: JSON.stringify(payload.body) },
      ),
    onSuccess: async () => {
      showSuccessToast(text("toastWorkflowUpdated"));
      await refreshAll();
      onClose();
    },
  });

  if (!orderId || !mode) return null;

  const activeOption = workflow?.availableActions.find((item) => item.action === selectedAction);
  const errorMessage =
    (editMutation.error instanceof ApiError && editMutation.error.message) ||
    (actionMutation.error instanceof ApiError && actionMutation.error.message) ||
    (detailQuery.error instanceof ApiError && detailQuery.error.message) ||
    null;

  function submitUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAction) return;
    actionMutation.mutate({
      action: selectedAction,
      body: {
        ...(actionNotes.trim() ? { notes: actionNotes.trim() } : {}),
        ...(selectedAction === "assign_designer" && selectedDesignerId ? { designerId: selectedDesignerId } : {}),
        ...(approvalChannel ? { channel: approvalChannel } : {}),
        ...(approvalDecision ? { decision: approvalDecision } : {}),
        ...(selectedAction === "record_design_decision" && approvalDecision === "REJECTED"
          ? { returnToDesignQueue }
          : {}),
        ...(selectedAction === "prepare_mass_tickets"
          ? {
              ...(massQty.trim() && order?.lines.length === 1 ? { massProductionQuantity: massQty.trim() } : {}),
              ...(massDueDateTime ? { dueDateTime: new Date(massDueDateTime).toISOString() } : {}),
              urgencyLevel: massUrgency,
              materialSource: massMaterialSource,
            }
          : {}),
      },
    });
  }

  function submitCancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cancelNotes.trim()) return;
    actionMutation.mutate({
      action: "cancel",
      body: { notes: cancelNotes.trim() },
    });
  }

  const headerTitle =
    mode === "view"
      ? text("viewOrderDetails")
      : mode === "edit"
        ? text("editJobOrder")
        : mode === "update"
          ? text("updateOrderStatus")
          : text("cancelJobOrder");

  return (
    <div
      className="ui-drawer-backdrop ui-confirm-backdrop action-alert-backdrop-layer"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !editMutation.isPending && !actionMutation.isPending) {
          onClose();
        }
      }}
    >
      <section
        className="ui-confirm-card user-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label={headerTitle}
      >
        <header className="ui-drawer-header">
          <div className="ui-confirm-title action-alert-title-icon">
            {mode === "view" && <Eye size={18} aria-hidden="true" />}
            {mode === "edit" && <Edit3 size={18} aria-hidden="true" />}
            {mode === "update" && <RefreshCw size={18} aria-hidden="true" />}
            {mode === "cancel" && <AlertTriangle size={18} aria-hidden="true" />}
            <div>
              <h3>{headerTitle}</h3>
              {order && <p>{order.orderNumber} · {order.client.name}</p>}
            </div>
          </div>
          <button type="button" className="secondary-button ui-drawer-close" onClick={onClose} aria-label={text("closeDialog")}>
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="ui-drawer-body">
          {detailQuery.isPending ? (
            <p className="state-message">{text("loading")}</p>
          ) : !order ? (
            <p className="inline-error">{errorMessage ?? text("loadFailed")}</p>
          ) : mode === "view" ? (
            <div className="page-stack" style={{ gap: "12px" }}>
              <dl className="financial-list">
                <div><dt>{text("orderNumber")}</dt><dd>{order.orderNumber}</dd></div>
                {order.title && <div><dt>{text("orderTitleOptional")}</dt><dd>{order.title}</dd></div>}
                <div><dt>{text("client")}</dt><dd>{order.client.name}</dd></div>
                <div>
                  <dt>{text("status")}</dt>
                  <dd>
                    <StatusBadge
                      label={statusLabelKeys[order.status] ? text(statusLabelKeys[order.status]) : order.status.replace(/_/g, " ")}
                    />
                  </dd>
                </div>
                <div><dt>{text("category")}</dt><dd>{order.category}</dd></div>
                <div><dt>{text("requiresDesignLabel")}</dt><dd>{order.requiresDesign !== false ? text("yes") : text("no")}</dd></div>
                <div><dt>{text("sampleRequiredOption")}</dt><dd>{order.sampleRequired !== false ? text("yes") : text("no")}</dd></div>
                <div><dt>{text("deadline")}</dt><dd>{order.deliveryDeadline ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}</dd></div>
                {canReadFinancial && order.totalAmount && (
                  <div><dt>{text("total")}</dt><dd><strong>{order.totalAmount} ETB</strong></dd></div>
                )}
              </dl>
              <div className="form-actions">
                <button type="button" className="secondary-button" onClick={onClose}>{text("closeDialog")}</button>
                <Link className="primary-button" to={`/orders/${order.id}`} onClick={onClose}>
                  <span>{text("openActionLabel")}</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : mode === "edit" ? (
            <form className="page-stack" onSubmit={(e) => { e.preventDefault(); editMutation.mutate(); }}>
              {order.status !== "PENDING_REVIEW" ? (
                <p className="inline-error">{text("orderNotEditable")}</p>
              ) : (
                <>
                  <label className="workflow-field">
                    <span>{text("orderTitleOptional")}</span>
                    <input maxLength={160} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                  </label>
                  <label className="workflow-field">
                    <span>{text("orderPriority")}</span>
                    <select value={editPriority} onChange={(e) => setEditPriority(e.target.value as "NORMAL" | "HIGH" | "URGENT")}>
                      <option value="NORMAL">{text("priorityNormal")}</option>
                      <option value="HIGH">{text("priorityHigh")}</option>
                      <option value="URGENT">{text("priorityUrgent")}</option>
                    </select>
                  </label>
                  <label className="workflow-field">
                    <span>{text("dueDate")}</span>
                    <input type="date" value={editDeadline} onChange={(e) => setEditDeadline(e.target.value)} />
                  </label>
                  <label className="checkbox-field">
                    <input type="checkbox" checked={editRequiresDesign} onChange={(e) => setEditRequiresDesign(e.target.checked)} />
                    <span>{text("requiresDesignLabel")}</span>
                  </label>
                  <label className="checkbox-field">
                    <input type="checkbox" checked={editSampleRequired} onChange={(e) => setEditSampleRequired(e.target.checked)} />
                    <span>{text("sampleRequiredOption")}</span>
                  </label>
                </>
              )}
              {errorMessage && <p className="inline-error" role="alert">{errorMessage}</p>}
              <div className="form-actions">
                <button type="button" className="secondary-button" onClick={onClose}>{text("cancel")}</button>
                {order.status === "PENDING_REVIEW" && (
                  <button type="submit" className="primary-button" disabled={editMutation.isPending}>
                    {editMutation.isPending ? text("saving") : text("save")}
                  </button>
                )}
              </div>
            </form>
          ) : mode === "update" ? (
            <form className="page-stack" onSubmit={submitUpdate}>
              <label className="workflow-field">
                <span>{text("nextStepTitle")}</span>
                <select
                  required
                  value={selectedAction}
                  onChange={(e) => setSelectedAction(e.target.value as OrderWorkflowAction | "")}
                >
                  <option value="">{text("chooseAction")}</option>
                  {(workflow?.availableActions ?? [])
                    .filter((item) => item.action !== "cancel")
                    .map((item) => (
                      <option key={item.action} value={item.action}>
                        {text(actionTranslationKeys[item.action])}
                      </option>
                    ))}
                </select>
              </label>
              {activeOption?.requiresDesigner && (
                <label className="workflow-field">
                  <span>{text("selectDesigner")}</span>
                  <select required value={selectedDesignerId} onChange={(e) => setSelectedDesignerId(e.target.value)}>
                    <option value="">{text("selectDesigner")}</option>
                    {(designersQuery.data?.data ?? []).map((d) => (
                      <option key={d.id} value={d.id}>{d.fullName}</option>
                    ))}
                  </select>
                </label>
              )}
              {activeOption?.requiresChannel && (
                <label className="workflow-field">
                  <span>{text("approvalChannel")}</span>
                  <select required value={approvalChannel} onChange={(e) => setApprovalChannel(e.target.value)}>
                    <option value="">{text("approvalChannel")}</option>
                    {approvalChannels.map((ch) => (
                      <option key={ch} value={ch}>{ch.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                </label>
              )}
              {activeOption?.requiresDecision && (
                <label className="workflow-field">
                  <span>{text("approvalDecision")}</span>
                  <select required value={approvalDecision} onChange={(e) => setApprovalDecision(e.target.value)}>
                    <option value="">{text("approvalDecision")}</option>
                    {approvalDecisions.map((dec) => (
                      <option key={dec} value={dec}>{dec.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                </label>
              )}
              {selectedAction === "record_design_decision" && approvalDecision === "REJECTED" && (
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={returnToDesignQueue}
                    onChange={(e) => setReturnToDesignQueue(e.target.checked)}
                  />
                  <span>{text("returnToDesignQueueLabel")}</span>
                </label>
              )}
              {selectedAction === "prepare_mass_tickets" && order && (
                <>
                  {order.lines.length === 1 && (
                    <label className="workflow-field">
                      <span>{text("massDispatchQtyLabel")}</span>
                      <input
                        type="number"
                        min="0.001"
                        step="any"
                        value={massQty}
                        onChange={(e) => setMassQty(e.target.value)}
                      />
                    </label>
                  )}
                  <label className="workflow-field">
                    <span>{text("massDispatchDueLabel")}</span>
                    <input
                      type="datetime-local"
                      value={massDueDateTime}
                      onChange={(e) => setMassDueDateTime(e.target.value)}
                    />
                  </label>
                  <label className="workflow-field">
                    <span>{text("urgencyLevelLabel")}</span>
                    <select
                      value={massUrgency}
                      onChange={(e) => setMassUrgency(e.target.value as typeof massUrgency)}
                    >
                      <option value="LOW">{text("urgencyLow")}</option>
                      <option value="MEDIUM">{text("urgencyMedium")}</option>
                      <option value="HIGH">{text("urgencyHigh")}</option>
                      <option value="EMERGENCY">{text("urgencyEmergency")}</option>
                    </select>
                  </label>
                  <label className="workflow-field">
                    <span>{text("materialSourceLabel")}</span>
                    <select
                      value={massMaterialSource}
                      onChange={(e) => setMassMaterialSource(e.target.value as typeof massMaterialSource)}
                    >
                      <option value="COMPANY_STOCK">{text("materialSourceCompanyStock")}</option>
                      <option value="CUSTOMER_SUPPLIED">{text("materialSourceCustomerSupplied")}</option>
                    </select>
                  </label>
                </>
              )}
              <label className="workflow-field">
                <span>{text("actionNotes")} {activeOption?.requiresNotes ? `· ${text("required")}` : `· ${text("optional")}`}</span>
                <textarea
                  rows={3}
                  value={actionNotes}
                  required={Boolean(activeOption?.requiresNotes)}
                  onChange={(e) => setActionNotes(e.target.value)}
                />
              </label>
              {errorMessage && <p className="inline-error" role="alert">{errorMessage}</p>}
              <div className="form-actions">
                <button type="button" className="secondary-button" onClick={onClose}>{text("cancel")}</button>
                <button type="submit" className="primary-button" disabled={!selectedAction || actionMutation.isPending}>
                  {actionMutation.isPending ? text("saving") : text("confirmAction")}
                </button>
              </div>
            </form>
          ) : (
            <form className="page-stack" onSubmit={submitCancel}>
              <p style={{ margin: 0, fontSize: "0.86rem" }}>{text("confirmDangerWarning")}</p>
              <label className="workflow-field">
                <span>{text("cancelReasonRequired")}</span>
                <textarea
                  rows={3}
                  required
                  value={cancelNotes}
                  onChange={(e) => setCancelNotes(e.target.value)}
                  placeholder={text("actionNotesPlaceholder")}
                />
              </label>
              {errorMessage && <p className="inline-error" role="alert">{errorMessage}</p>}
              <div className="form-actions">
                <button type="button" className="secondary-button" onClick={onClose}>{text("cancel")}</button>
                <button type="submit" className="secondary-button workflow-danger-button" disabled={!cancelNotes.trim() || actionMutation.isPending}>
                  {actionMutation.isPending ? text("saving") : text("cancelJobOrder")}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
