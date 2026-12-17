import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Clock3, Columns3, FileImage, List } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, apiClient } from "../../lib/api";
import { useSession } from "../../auth/SessionContext";
import { formatDateForUser } from "../../lib/dateFormat";
import { translate, type Language, type TranslationKey } from "../../lib/translations";

interface DesignQueueItem {
  id: string;
  orderNumber: string;
  status: string;
  deliveryDeadline: string | null;
  designRevisions?: number;
  canClaim?: boolean;
  updatedAt: string;
  client: { id: string; name: string };
  designer: { id: string; fullName: string } | null;
  latestProof: { id: string; version: number; originalName: string; thumbnailUrl: string | null } | null;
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
  AWAITING_DESIGN_APPROVAL: "statusAwaitingDesignApproval",
  AWAITING_SAMPLE_APPROVAL: "statusAwaitingSampleApproval",
};

const designColumns = [
  "DESIGN_QUEUED",
  "DESIGN_IN_PROGRESS",
  "AWAITING_DESIGN_APPROVAL",
  "AWAITING_SAMPLE_APPROVAL",
] as const;

export function DesignQueuePage({ language }: { language: Language }) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const text = (key: TranslationKey) => translate(language, key);
  const queueQuery = useQuery({
    queryKey: ["design-queue"],
    queryFn: () => apiClient.request<{ data: DesignQueueItem[] }>("/design/queue"),
    refetchInterval: 60_000,
  });
  const claimMutation = useMutation({
    mutationFn: (orderId: string) =>
      apiClient.request(`/orders/${encodeURIComponent(orderId)}/actions/claim_design`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["design-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });
  const errorMessage = queueQuery.error instanceof ApiError
    ? queueQuery.error.message
    : queueQuery.error instanceof Error
      ? queueQuery.error.message
      : null;

  if (queueQuery.isPending) return <p className="state-message">{text("loading")}</p>;
  if (errorMessage) {
    return (
      <div className="state-message state-error" role="alert">
        <p>{errorMessage || text("loadFailed")}</p>
        <button className="secondary-button" type="button" onClick={() => void queueQuery.refetch()}>
          {text("retry")}
        </button>
      </div>
    );
  }

  const items = queueQuery.data?.data ?? [];
  return (
    <div className="page-stack design-queue-page">
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{text("designQueue")}</p>
          <h2>{text("designQueue")}</h2>
          <p>{text("designQueueDescription")}</p>
        </div>
        <div className="order-view-toggle" role="group" aria-label={text("designQueue")}>
          <button
            className={viewMode === "list" ? "primary-button" : "secondary-button"}
            type="button"
            onClick={() => setViewMode("list")}
          >
            <List size={15} /> {text("listView")}
          </button>
          <button
            className={viewMode === "board" ? "primary-button" : "secondary-button"}
            type="button"
            onClick={() => setViewMode("board")}
          >
            <Columns3 size={15} /> {text("kanbanView")}
          </button>
        </div>
      </div>

      {claimMutation.error && (
        <p className="inline-error" role="alert">
          {claimMutation.error instanceof ApiError ? claimMutation.error.message : text("saveFailed")}
        </p>
      )}

      {items.length ? (
        viewMode === "board" ? (
          <div className="order-kanban-board">
            {designColumns.map((status) => {
              const columnItems = items.filter((item) => item.status === status);
              return (
                <section className="order-kanban-column" key={status}>
                  <div className="order-kanban-column-header">
                    <span>{text(queueStatusLabels[status])}</span>
                    <span>{columnItems.length}</span>
                  </div>
                  {columnItems.map((item) => (
                    <article className="order-kanban-card" key={item.id}>
                      <Link className="table-primary-link" to={`/orders/${encodeURIComponent(item.id)}`}>
                        <strong>{item.orderNumber} · {item.client.name}</strong>
                      </Link>
                      <small>{item.designer?.fullName ?? text("designerNotAssigned")}</small>
                      {typeof item.designRevisions === "number" && item.designRevisions > 0 && (
                        <small>{text("designRevisions")}: {item.designRevisions}</small>
                      )}
                      {item.deliveryDeadline && (
                        <small>
                          {text("deadline")}: {formatDateForUser(item.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN")}
                        </small>
                      )}
                      {item.canClaim && (
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={claimMutation.isPending}
                          onClick={() => claimMutation.mutate(item.id)}
                        >
                          {claimMutation.isPending ? text("claimingDesign") : text("claimDesignWork")}
                        </button>
                      )}
                    </article>
                  ))}
                </section>
              );
            })}
          </div>
        ) : (
          <div className="design-queue-list">
            {items.map((item) => (
              <div className="design-queue-item content-card" key={item.id}>
                <span className="design-queue-icon"><FileImage size={18} /></span>
                <span className="design-queue-copy">
                  <Link className="table-primary-link" to={`/orders/${encodeURIComponent(item.id)}`}>
                    <strong>{item.orderNumber} · {item.client.name}</strong>
                  </Link>
                  <small>
                    {text(queueStatusLabels[item.status] ?? "status")} · {item.designer?.fullName ?? text("designerNotAssigned")}
                    {typeof item.designRevisions === "number" && item.designRevisions > 0 ? ` · ${text("designRevisions")} ${item.designRevisions}` : ""}
                  </small>
                  {item.latestProof && (
                    <small>{text("fileVersion")} {item.latestProof.version} · {item.latestProof.originalName}</small>
                  )}
                  {item.pendingApproval && (
                    <small className={item.pendingApproval.isStalled ? "approval-warning" : "design-queue-pending"}>
                      {item.pendingApproval.isStalled && <Clock3 size={13} />}
                      {item.pendingApproval.isStalled ? text("approvalStalled") : text("pendingApproval")}
                    </small>
                  )}
                </span>
                <span className="design-queue-deadline">
                  {item.deliveryDeadline
                    ? formatDateForUser(item.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN")
                    : "—"}
                </span>
                {item.canClaim ? (
                  <button
                    className="secondary-button"
                    type="button"
                    disabled={claimMutation.isPending}
                    onClick={() => claimMutation.mutate(item.id)}
                  >
                    {claimMutation.isPending ? text("claimingDesign") : text("claimDesignWork")}
                  </button>
                ) : (
                  <Link to={`/orders/${encodeURIComponent(item.id)}`} aria-label={item.orderNumber}>
                    <ArrowUpRight size={16} />
                  </Link>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <section className="content-card state-message">{text("noDesignQueueItems")}</section>
      )}
    </div>
  );
}
