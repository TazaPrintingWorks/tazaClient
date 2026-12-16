import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Clock3, FileImage } from "lucide-react";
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

export function DesignQueuePage({ language }: { language: Language }) {
  const { user } = useSession();
  const text = (key: TranslationKey) => translate(language, key);
  const queueQuery = useQuery({
    queryKey: ["design-queue"],
    queryFn: () => apiClient.request<{ data: DesignQueueItem[] }>("/design/queue"),
    refetchInterval: 60_000,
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
      </div>

      {items.length ? (
        <div className="design-queue-list">
          {items.map((item) => (
            <Link className="design-queue-item content-card" to={`/orders/${encodeURIComponent(item.id)}`} key={item.id}>
              <span className="design-queue-icon"><FileImage size={18} /></span>
              <span className="design-queue-copy">
                <strong>{item.orderNumber} · {item.client.name}</strong>
                <small>
                  {text(queueStatusLabels[item.status] ?? "status")} · {item.designer?.fullName ?? text("designerNotAssigned")}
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
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </div>
      ) : (
        <section className="content-card state-message">{text("noDesignQueueItems")}</section>
      )}
    </div>
  );
}
