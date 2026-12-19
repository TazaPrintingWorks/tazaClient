import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Clock3, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ApiError, apiClient } from "../../lib/api";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { formatDateForUser } from "../../lib/dateFormat";
import { translate, type Language, type TranslationKey } from "../../lib/translations";

interface DesignQueueItem {
  id: string;
  orderNumber: string;
  status: string;
  deliveryDeadline: string | null;
  designRevisions?: number;
  canClaim?: boolean;
  canStart?: boolean;
  updatedAt: string;
  client: { id: string; name: string };
  designer: { id: string; fullName: string } | null;
  pendingApproval: {
    id: string;
    type: "DESIGN" | "SAMPLE";
    channel: string;
    dispatchedAt: string;
    isStalled: boolean;
  } | null;
}

const queueStatusLabels: Record<string, TranslationKey> = {
  DESIGN_QUEUED: "statusDesignQueued",
  DESIGN_IN_PROGRESS: "statusDesignInProgress",
  DESIGN_SUBMITTED: "statusDesignSubmitted",
  AWAITING_DESIGN_APPROVAL: "statusAwaitingDesignApproval",
  AWAITING_SAMPLE_APPROVAL: "statusAwaitingSampleApproval",
};

export function DesignQueuePage({ language }: { language: Language }) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [confirmSentItem, setConfirmSentItem] = useState<DesignQueueItem | null>(null);
  const [sentChannel, setSentChannel] = useState<"TELEGRAM" | "FLASH_DRIVE" | "WHATSAPP" | "PHYSICAL_HANDOVER" | "EMAIL">("TELEGRAM");
  const [sentNotes, setSentNotes] = useState("");
  const text = (key: TranslationKey) => translate(language, key);
  const isDesigner = user?.role === "DESIGNER";
  const isManager = user?.role === "FIRST_MANAGER" || user?.role === "SECOND_MANAGER" || user?.role === "SYSTEM_ADMIN";
  const queueQuery = useQuery({
    queryKey: ["design-queue"],
    queryFn: () => apiClient.request<{ data: DesignQueueItem[] }>("/design/queue"),
    refetchInterval: 30_000,
  });

  async function refreshQueues() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["design-queue"] }),
      queryClient.invalidateQueries({ queryKey: ["orders"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  }

  const claimMutation = useMutation({
    mutationFn: (orderId: string) => apiClient.request(`/orders/${encodeURIComponent(orderId)}/actions/claim_design`, {
      method: "POST", body: JSON.stringify({}),
    }),
    onSuccess: async () => { showSuccessToast(text("toastDesignClaimed")); await refreshQueues(); },
  });
  const startMutation = useMutation({
    mutationFn: (orderId: string) => apiClient.request(`/orders/${encodeURIComponent(orderId)}/actions/start_design`, {
      method: "POST", body: JSON.stringify({}),
    }),
    onSuccess: async () => { showSuccessToast(text("toastDesignStarted")); await refreshQueues(); },
  });
  const confirmSentMutation = useMutation({
    mutationFn: ({ orderId }: { orderId: string }) => apiClient.request(
      `/design/orders/${encodeURIComponent(orderId)}/confirm-design-sent`,
      { method: "POST", body: JSON.stringify({ channel: sentChannel, ...(sentNotes.trim() ? { notes: sentNotes.trim() } : {}) }) },
    ),
    onSuccess: async () => {
      showSuccessToast(text("confirmDesignSentSuccess"));
      setConfirmSentItem(null);
      setSentNotes("");
      await refreshQueues();
    },
  });

  const allItems = queueQuery.data?.data ?? [];
  const visibleItems = allItems.filter((item) => statusFilter === "ALL" || item.status === statusFilter);
  const { page, setPage, totalPages, pagedItems } = usePagination(visibleItems, 12, statusFilter);
  const errorMessage = queueQuery.error instanceof ApiError
    ? queueQuery.error.message
    : queueQuery.error instanceof Error ? queueQuery.error.message : null;

  if (queueQuery.isPending) return <p className="state-message">{text("loading")}</p>;
  if (errorMessage) return <div className="state-message state-error" role="alert"><p>{errorMessage}</p><button className="secondary-button" type="button" onClick={() => void queueQuery.refetch()}>{text("retry")}</button></div>;

  const filters = [
    ["ALL", text("allStatuses")],
    ["DESIGN_QUEUED", text("statusDesignQueued")],
    ["DESIGN_IN_PROGRESS", text("statusDesignInProgress")],
    ["DESIGN_SUBMITTED", text("statusDesignSubmitted")],
    ["AWAITING_DESIGN_APPROVAL", text("statusAwaitingDesignApproval")],
  ] as const;

  return (
    <div className="page-stack design-queue-page">
      <PageHeader eyebrow={text("productionGroup")} title={text("designQueue")} subtitle={text("designQueueDescription")} />
      <div className="sub-pill-tabs" role="tablist" aria-label={text("designQueue")}>
        {filters.map(([key, label]) => (
          <button key={key} type="button" className={`sub-pill-tab${statusFilter === key ? " active" : ""}`} onClick={() => setStatusFilter(key)}>{label}</button>
        ))}
      </div>
      {(claimMutation.error || startMutation.error || confirmSentMutation.error) && (
        <p className="inline-error" role="alert">
          {[claimMutation.error, startMutation.error, confirmSentMutation.error].find(Boolean) instanceof ApiError
            ? ([claimMutation.error, startMutation.error, confirmSentMutation.error].find(Boolean) as ApiError).message
            : text("saveFailed")}
        </p>
      )}
      {pagedItems.length ? (
        <>
          <div className="table-scroll">
            <table className="data-table design-queue-table">
              <thead><tr>
                <th>{text("orderNumber")}</th>
                <th>{text("client")}</th>
                <th>{text("assignedDesigner")}</th>
                <th>{text("status")}</th>
                <th>{text("deadline")}</th>
                <th>{text("actions")}</th>
              </tr></thead>
              <tbody>
                {pagedItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {isManager ? (
                        <Link className="table-primary-link" to={`/orders/${encodeURIComponent(item.id)}`}><strong>{item.orderNumber}</strong></Link>
                      ) : (
                        <strong>{item.orderNumber}</strong>
                      )}
                    </td>
                    <td>{item.client.name}</td>
                    <td>{item.designer?.fullName ?? text("designerNotAssigned")}</td>
                    <td>
                      <StatusBadge label={text(queueStatusLabels[item.status] ?? "status")} />
                      {(item.designRevisions ?? 0) > 0 && (item.status === "DESIGN_QUEUED" || item.status === "DESIGN_IN_PROGRESS") && (
                        <StatusBadge label={text("highPriorityRevisionBadge")} tone="crimson" icon="warning" />
                      )}
                      {item.pendingApproval?.isStalled && <small className="approval-warning"><Clock3 size={12} /> {text("approvalStalled")}</small>}
                    </td>
                    <td>{item.deliveryDeadline ? formatDateForUser(item.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}</td>
                    <td>
                      <div className="inventory-row-actions">
                        {isDesigner && item.canClaim && <button className="secondary-button compact-btn" type="button" disabled={claimMutation.isPending} onClick={() => claimMutation.mutate(item.id)}>{text("claimDesignWork")}</button>}
                        {isDesigner && item.canStart && <button className="primary-button compact-btn" type="button" disabled={startMutation.isPending} onClick={() => startMutation.mutate(item.id)}>{text("actionStartDesign")}</button>}
                        {isDesigner && item.status === "DESIGN_IN_PROGRESS" && item.designer?.id === user?.id && <button className="secondary-button compact-btn" type="button" onClick={() => setConfirmSentItem(item)}><Send size={14} /> {text("confirmDesignSentBtn")}</button>}
                        {isManager && item.status === "DESIGN_SUBMITTED" && <Link className="primary-button compact-btn" to={`/orders/${encodeURIComponent(item.id)}`}>{text("reviewDesignHandoff")} <ArrowUpRight size={14} /></Link>}
                        {isManager && item.status !== "DESIGN_SUBMITTED" && <Link className="secondary-button compact-btn" to={`/orders/${encodeURIComponent(item.id)}`}>{text("openActionLabel")} <ArrowUpRight size={14} /></Link>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      ) : <section className="content-card state-message">{text("noDesignQueueItems")}</section>}

      <ActionDrawer open={Boolean(confirmSentItem)} title={text("confirmDesignSentTitle")} subtitle={confirmSentItem ? `${confirmSentItem.orderNumber} · ${confirmSentItem.client.name}` : undefined} closeLabel={text("closeDialogLabel")} onClose={() => setConfirmSentItem(null)}>
        {confirmSentItem && <form className="page-stack" onSubmit={(event: FormEvent) => { event.preventDefault(); confirmSentMutation.mutate({ orderId: confirmSentItem.id }); }}>
          <p className="form-note">{text("designHandoffHelper")}</p>
          <label className="workflow-field"><span>{text("handoffChannel")} · {text("required")}</span>
            <select value={sentChannel} onChange={(event) => setSentChannel(event.target.value as typeof sentChannel)}>
              <option value="TELEGRAM">{text("channelTelegram")}</option><option value="FLASH_DRIVE">{text("channelFlashDrive")}</option><option value="WHATSAPP">{text("channelWhatsApp")}</option><option value="PHYSICAL_HANDOVER">{text("channelPhysicalHandover")}</option><option value="EMAIL">{text("channelEmail")}</option>
            </select>
          </label>
          <label className="workflow-field"><span>{text("notes")} · {text("optional")}</span><textarea rows={3} maxLength={1000} value={sentNotes} onChange={(event) => setSentNotes(event.target.value)} placeholder={text("actionNotesPlaceholder")} /></label>
          <div className="form-actions"><button type="button" className="secondary-button" onClick={() => setConfirmSentItem(null)}>{text("cancel")}</button><button type="submit" className="primary-button" disabled={confirmSentMutation.isPending}><Send size={14} /> {confirmSentMutation.isPending ? text("saving") : text("confirmDesignSentBtn")}</button></div>
        </form>}
      </ActionDrawer>
    </div>
  );
}
