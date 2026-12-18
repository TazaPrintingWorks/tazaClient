import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  FileImage,
  Link2,
  Pencil,
  Printer,
  UserRound,
} from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { BlockerNotice } from "../../components/ui/BlockerNotice";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { NextActionCard } from "../../components/ui/NextActionCard";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { ApiError, apiClient, type AssignableDesigner, type OrderWorkflowAction, type OrderWorkflowSnapshot } from "../../lib/api";
import { translate, type Language, type TranslationKey } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";

interface OrderLine {
  id: string;
  itemType: "PRINT" | "GARMENT" | string;
  description: string;
  quantity: string;
  unit: string;
  unitPrice?: string;
  subtotalAmount?: string;
  vatAmount?: string;
  withholdingTaxAmount?: string;
  specification?: PrintSpecification | GarmentSpecification | null;
}

type GarmentSize = "S" | "M" | "L" | "XL" | "2XL" | "3XL";

interface PrintSpecification {
  type: "PRINT";
  width: string;
  height: string;
  dimensionUnit: "MM" | "CM" | "M";
  substrate: string;
}

interface GarmentSpecification {
  type: "GARMENT";
  sizeQuantities: Record<GarmentSize, string>;
}

const garmentSizes: GarmentSize[] = ["S", "M", "L", "XL", "2XL", "3XL"];
const garmentSizeLabels: Record<GarmentSize, TranslationKey> = {
  S: "sizeS",
  M: "sizeM",
  L: "sizeL",
  XL: "sizeXL",
  "2XL": "size2XL",
  "3XL": "size3XL",
};

function garmentSizesSummary(quantities: Record<GarmentSize, string>, text: (key: TranslationKey) => string) {
  return garmentSizes
    .filter((size) => Number(quantities[size]) > 0)
    .map((size) => `${text(garmentSizeLabels[size])}: ${quantities[size]}`)
    .join(" · ");
}

interface OrderDetail {
  id: string;
  orderNumber: string;
  title?: string | null;
  priority?: "NORMAL" | "HIGH" | "URGENT";
  sampleRequired?: boolean;
  category: string;
  status: string;
  deliveryDeadline: string | null;
  createdAt: string;
  client: { id: string; name: string };
  designer?: { id: string; fullName: string } | null;
  linkedOrders: LinkedOrder[];
  lines: OrderLine[];
  designFiles?: OrderFileMetadata[];
  approvals?: OrderApproval[];
  designRevisions: number;
  sampleRevisions: number;
  totalAmount?: string;
  paymentStatus?: string;
  paymentTerms?: string;
  depositGate?: string;
}

interface ProductionTicketSummary {
  id: string;
  kind: "SAMPLE" | "MASS";
  status: string;
  floorScope: "PRINTING" | "GARMENT" | string;
  revision: number;
  targetQuantity: string;
  pauseReason: string | null;
  assignedTo: { id: string; fullName: string } | null;
  orderLine: { description: string; unit: string };
  outputs: Array<{ goodQuantity: string; scrapQuantity: string }>;
}

interface ClientMaterialReceiptItem {
  id: string;
  itemName: string;
  quantity: string;
  unit: string;
  conditionNotes: string | null;
  receivedAt: string;
  receivedBy: { id: string; fullName: string };
}

interface DraftLineEdit {
  itemType: "PRINT" | "GARMENT";
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  subtotalAmount: string;
  vatAmount: string;
  withholdingTaxAmount: string;
  specification: PrintSpecification | GarmentSpecification;
}

type OrderDetailTab = "overview" | "materials" | "design" | "production" | "billing" | "history";

interface OrderBillingSummary {
  orders: Array<{
    id: string;
    totalAmount: string;
    paymentTerms: string;
    paymentStatus: string;
    creditAuthorizations: Array<{
      id: string;
      amount: string;
      reason: string;
      createdAt: string;
      authorizedBy: string;
    }>;
    deliveries: Array<{
      id: string;
      status: string;
      recipientName: string;
      recipientPhone?: string | null;
      createdAt: string;
      deliveredAt: string | null;
    }>;
  }>;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    orderId: string;
    kind: "DEPOSIT" | "FINAL";
    amount: string;
    balanceDue: string;
    dueAt: string | null;
    createdAt: string;
    payments: Array<{
      id: string;
      amount: string;
      method: string;
      receivedAt: string;
      fiscalReceiptNumber?: string | null;
    }>;
  }>;
}

interface OrderFileMetadata {
  id: string;
  kind: "PROOF" | "SOURCE" | "APPROVAL_ATTACHMENT" | "SAMPLE_PHOTO";
  version: number;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  lockedAt: string | null;
  createdAt: string;
  downloadUrl: string;
  thumbnailUrl?: string;
}

interface OrderApproval {
  id: string;
  type: "DESIGN" | "SAMPLE";
  channel: "TELEGRAM" | "WHATSAPP" | "FLASH_DRIVE" | "PHYSICAL_HANDOVER" | "EMAIL";
  clientContact?: string | null;
  decision: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED" | null;
  dispatchNotes: string | null;
  decisionNotes: string | null;
  revision: number;
  dispatchedAt: string;
  decidedAt: string | null;
  isStalled: boolean;
  loggedBy: string;
  decidedBy: string | null;
  proof: OrderFileMetadata | null;
  attachments: OrderFileMetadata[];
}

interface LinkedOrder {
  id: string;
  orderNumber: string;
  category: string;
  status: string;
}

type LinkCandidate = LinkedOrder;

interface OrderTimelineEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  action: string;
  notes: string | null;
  changedBy: string;
  createdAt: string;
}

interface MaterialSummaryEntry {
  itemId: string;
  itemName: string;
  unit: string;
  plannedQuantity: string;
  actualUsedQuantity: string;
  returnedQuantity: string;
  varianceQuantity: string;
}

interface OrderDetailResponse {
  data: OrderDetail;
  workflow: OrderWorkflowSnapshot;
  timeline: OrderTimelineEntry[];
  materialSummary?: MaterialSummaryEntry[];
  productionTickets?: ProductionTicketSummary[];
}

interface WorkflowActionResponse {
  data: {
    id: string;
    status: string;
    assignedDesigner: AssignableDesigner | null;
  };
}

interface OrderLinkResponse {
  data: {
    id: string;
    linkedOrderId: string;
    linkType: string;
    createdAt: string;
  };
}

interface QuotationDetails {
  id: string;
  orderNumber: string;
  category: string;
  status: string;
  paymentTerms: string;
  depositGate: string;
  deliveryDeadline: string | null;
  createdAt: string;
  client: {
    id: string;
    name: string;
    type: string;
    phone: string | null;
    email: string | null;
    tin: string | null;
  };
  lines: Array<{
    id: string;
    itemType: string;
    description: string;
    quantity: string;
    unit: string;
    specification: PrintSpecification | GarmentSpecification | null;
    unitPrice: string;
    subtotalAmount: string;
    vatAmount: string;
    withholdingTaxAmount: string;
  }>;
  subtotalSum: string;
  vatSum: string;
  withholdingSum: string;
  totalAmount: string;
}

const lifecycleStatuses = [
  "PENDING_REVIEW",
  "QUOTED",
  "DEPOSIT_PENDING",
  "DESIGN_QUEUED",
  "DESIGN_IN_PROGRESS",
  "AWAITING_DESIGN_APPROVAL",
  "DESIGN_APPROVED",
  "SAMPLE_PRODUCTION",
  "AWAITING_SAMPLE_APPROVAL",
  "SAMPLE_APPROVED",
  "MASS_PRODUCTION",
  "PRODUCTION_COMPLETED",
  "READY_FOR_DELIVERY",
  "DELIVERED_AND_CLOSED",
] as const;

const statusTranslationKeys: Record<string, TranslationKey> = {
  PENDING_REVIEW: "statusPendingReview",
  QUOTED: "statusQuoted",
  DEPOSIT_PENDING: "statusDepositPending",
  DESIGN_QUEUED: "statusDesignQueued",
  DESIGN_IN_PROGRESS: "statusDesignInProgress",
  AWAITING_DESIGN_APPROVAL: "statusAwaitingDesignApproval",
  DESIGN_APPROVED: "statusDesignApproved",
  SAMPLE_PRODUCTION: "statusSampleProduction",
  AWAITING_SAMPLE_APPROVAL: "statusAwaitingSampleApproval",
  SAMPLE_APPROVED: "statusSampleApproved",
  MASS_PRODUCTION: "statusMassProduction",
  PRODUCTION_COMPLETED: "statusProductionCompleted",
  READY_FOR_DELIVERY: "statusReadyForDelivery",
  DELIVERED_AND_CLOSED: "statusDeliveredAndClosed",
  ON_HOLD: "statusOnHold",
  CANCELLED: "statusCancelled",
};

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

const blockerTranslationKeys: Record<string, TranslationKey> = {
  DEPOSIT_CLEARANCE_REQUIRED: "blockerDepositClearance",
  PRODUCTION_DEPOSIT_CLEARANCE_REQUIRED: "blockerProductionDepositClearance",
  DESIGNER_ASSIGNMENT_REQUIRED: "blockerDesignerAssignment",
  ORDER_ASSIGNED_TO_ANOTHER_DESIGNER: "blockerAssignedToAnotherDesigner",
  PROOF_UPLOAD_REQUIRED: "blockerProofUpload",
  DESIGN_APPROVAL_ALREADY_PENDING: "blockerDesignApprovalPending",
  DESIGN_APPROVAL_REQUIRED: "blockerDesignApproval",
  SAMPLE_TICKET_REQUIRED: "blockerSampleTicket",
  SAMPLE_PROOF_REQUIRED: "blockerSampleProof",
  SAMPLE_APPROVAL_REQUIRED: "blockerSampleApproval",
  MATERIAL_RESERVATION_REQUIRED: "blockerMaterialReservation",
  PRODUCTION_OUTPUT_REQUIRED: "blockerProductionOutput",
  BILLING_AND_DELIVERY_REQUIRED: "blockerBillingDelivery",
  DELIVERY_RECORD_REQUIRED: "blockerDeliveryRecord",
};

const blockerResolverKey: Record<string, TranslationKey> = {
  DEPOSIT_CLEARANCE_REQUIRED: "resolverAccountantManager",
  PRODUCTION_DEPOSIT_CLEARANCE_REQUIRED: "resolverAccountantManager",
  DESIGNER_ASSIGNMENT_REQUIRED: "resolverManager",
  ORDER_ASSIGNED_TO_ANOTHER_DESIGNER: "resolverDesigner",
  PROOF_UPLOAD_REQUIRED: "resolverDesigner",
  DESIGN_APPROVAL_ALREADY_PENDING: "resolverManager",
  DESIGN_APPROVAL_REQUIRED: "resolverManager",
  SAMPLE_TICKET_REQUIRED: "resolverManager",
  SAMPLE_PROOF_REQUIRED: "resolverFloor",
  SAMPLE_APPROVAL_REQUIRED: "resolverManager",
  MATERIAL_RESERVATION_REQUIRED: "resolverStoreSecondManager",
  PRODUCTION_OUTPUT_REQUIRED: "resolverFloor",
  BILLING_AND_DELIVERY_REQUIRED: "resolverAccountantManager",
  DELIVERY_RECORD_REQUIRED: "resolverAccountantManager",
};

function ownerKeyForStatus(status: string, category: string): TranslationKey {
  if (status === "PENDING_REVIEW" || status === "QUOTED" || status === "DEPOSIT_PENDING") {
    return "resolverAccountantManager";
  }
  if (status === "DESIGN_QUEUED" || status === "DESIGN_IN_PROGRESS") {
    return "resolverDesigner";
  }
  if (status === "AWAITING_DESIGN_APPROVAL" || status === "AWAITING_SAMPLE_APPROVAL" || status === "DESIGN_APPROVED" || status === "ON_HOLD") {
    return "resolverManager";
  }
  if (status === "SAMPLE_APPROVED") {
    return "resolverStoreSecondManager";
  }
  if (status === "SAMPLE_PRODUCTION" || status === "MASS_PRODUCTION") {
    return category === "PRINTING" ? "largeFormat" : category === "GARMENT" ? "garment" : "resolverFloor";
  }
  return "resolverAccountantManager";
}

const approvalChannelTranslationKeys: Record<OrderApproval["channel"], TranslationKey> = {
  TELEGRAM: "channelTelegram",
  WHATSAPP: "channelWhatsApp",
  FLASH_DRIVE: "channelFlashDrive",
  PHYSICAL_HANDOVER: "channelPhysicalHandover",
  EMAIL: "channelEmail",
};

const approvalDecisionTranslationKeys: Record<NonNullable<OrderApproval["decision"]>, TranslationKey> = {
  APPROVED: "approvalApproved",
  CHANGES_REQUESTED: "approvalChangesRequested",
  REJECTED: "approvalRejected",
};

function formatFileSize(sizeBytes: number) {
  if (sizeBytes < 1024 * 1024) return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function PrivateFileCard({ file, language }: { file: OrderFileMetadata; language: Language }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const text = (key: TranslationKey) => translate(language, key);
  const previewQuery = useQuery({
    queryKey: ["order-file-preview", file.id],
    queryFn: () => apiClient.requestBlob(file.thumbnailUrl!),
    enabled: Boolean(file.thumbnailUrl),
  });
  const downloadMutation = useMutation({
    mutationFn: async () => {
      const blob = await apiClient.requestBlob(file.downloadUrl);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = file.originalName;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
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

  const downloadError = downloadMutation.error instanceof ApiError
    ? downloadMutation.error.message
    : downloadMutation.error instanceof Error
      ? downloadMutation.error.message
      : null;

  return (
    <article className="design-file-card">
      {previewUrl ? (
        <img className="design-file-preview" src={previewUrl} alt={file.originalName} />
      ) : (
        <div className="design-file-placeholder" aria-hidden="true"><FileImage size={24} /></div>
      )}
      <div className="design-file-copy">
        <strong title={file.originalName}>{file.originalName}</strong>
        <small>{file.kind.replace(/_/g, " ")} · {text("fileVersion")} {file.version} · {formatFileSize(file.sizeBytes)}</small>
        {file.lockedAt && <small className="design-file-locked">{text("approvalApproved")}</small>}
        {previewQuery.error && <small className="field-error">{text("loadFailed")}</small>}
      </div>
      <button
        className="secondary-button design-file-download"
        type="button"
        onClick={() => downloadMutation.mutate()}
        aria-label={text("downloadFile")}
        title={text("downloadFile")}
        disabled={downloadMutation.isPending}
      >
        <Download size={16} />
      </button>
      {downloadError && <p className="field-error design-file-error" role="alert">{downloadError}</p>}
    </article>
  );
}

export function OrderDetailPage({ language }: { language: Language }) {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useSession();
  const queryClient = useQueryClient();
  const [selectedAction, setSelectedAction] = useState<OrderWorkflowAction | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [quotationOpen, setQuotationOpen] = useState(false);
  const [editDraftOpen, setEditDraftOpen] = useState(false);
  const [draftPaymentTerms, setDraftPaymentTerms] = useState<"FULL_UPFRONT" | "DEPOSIT" | "ON_DELIVERY" | "CREDIT">("FULL_UPFRONT");
  const [draftDepositGate, setDraftDepositGate] = useState<"BEFORE_DESIGN" | "BEFORE_PRODUCTION">("BEFORE_PRODUCTION");
  const [draftDeadline, setDraftDeadline] = useState("");
  const [draftLines, setDraftLines] = useState<DraftLineEdit[]>([]);
  const [draftMessage, setDraftMessage] = useState("");
  const [clientMaterialName, setClientMaterialName] = useState("");
  const [clientMaterialQty, setClientMaterialQty] = useState("");
  const [clientMaterialUnit, setClientMaterialUnit] = useState("");
  const [clientMaterialNotes, setClientMaterialNotes] = useState("");
  const [actionNotes, setActionNotes] = useState("");
  const [selectedDesignerId, setSelectedDesignerId] = useState("");
  const [selectedLinkedOrderId, setSelectedLinkedOrderId] = useState("");
  const [approvalChannel, setApprovalChannel] = useState("");
  const [approvalClientContact, setApprovalClientContact] = useState("");
  const [approvalDecision, setApprovalDecision] = useState("");
  const [reopenDesign, setReopenDesign] = useState(false);
  const [selectedAttachmentIds, setSelectedAttachmentIds] = useState<string[]>([]);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [approvalEvidenceFile, setApprovalEvidenceFile] = useState<File | null>(null);
  const [activeOrderTab, setActiveOrderTab] = useState<OrderDetailTab>("overview");
  const orderTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const text = (key: TranslationKey) => translate(language, key);

  useEffect(() => {
    setSelectedAction(null);
    setConfirmOpen(false);
    setQuotationOpen(false);
    setEditDraftOpen(false);
    setDraftMessage("");
    setActiveOrderTab("overview");
  }, [id]);

  const orderQuery = useQuery({
    queryKey: ["order", id],
    queryFn: () => apiClient.request<OrderDetailResponse>(`/orders/${encodeURIComponent(id)}`),
    enabled: Boolean(id),
  });

  const order = orderQuery.data?.data;
  const designFiles = order?.designFiles ?? [];
  const approvals = order?.approvals ?? [];
  const productionTickets = orderQuery.data?.productionTickets ?? [];
  const workflow = orderQuery.data?.workflow;
  const needsDesignerList = workflow?.availableActions.some((item) => item.action === "assign_designer") ?? false;

  const designersQuery = useQuery({
    queryKey: ["order-designers", id],
    queryFn: () => apiClient.request<{ data: AssignableDesigner[] }>("/orders/designers"),
    enabled: needsDesignerList,
  });

  const canManageLinks = user?.permissions.includes("orders:workflow:manage") ?? false;
  const canCreateOrders = user?.permissions.includes("orders:create") ?? false;
  const canReadQuotation = order?.totalAmount !== undefined;
  const canReadProduction = user?.permissions.includes("production:read") ?? false;
  const canAccessBilling = (user?.permissions.includes("billing:read") ?? false) && canReadQuotation;
  const orderBillingQuery = useQuery({
    queryKey: ["billing", "overview", "order", id],
    queryFn: () => apiClient.request<{ data: OrderBillingSummary }>("/billing/overview"),
    enabled: Boolean(id) && canAccessBilling && activeOrderTab === "billing",
  });
  const quotationQuery = useQuery({
    queryKey: ["order-quotation", id],
    queryFn: () => apiClient.request<{ data: QuotationDetails }>(`/orders/${encodeURIComponent(id)}/quotation`),
    enabled: Boolean(id) && quotationOpen && canReadQuotation,
  });
  const duplicateMutation = useMutation({
    mutationFn: () => apiClient.request<{ data: { id: string } }>(`/orders/${encodeURIComponent(id)}/duplicate`, {
      method: "POST",
    }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      navigate(`/orders/${encodeURIComponent(result.data.id)}`);
    },
  });
  const canReadClientMaterials =
    (user?.permissions.includes("orders:read") ?? false) ||
    (user?.permissions.includes("production:read") ?? false);
  const canRecordClientMaterials =
    (user?.permissions.includes("orders:workflow:manage") ?? false) ||
    ((user?.role === "PRINT_LEAD" || user?.role === "GARMENT_LEAD") &&
      (user?.permissions.includes("floor-inventory:read") ?? false));
  const clientMaterialsQuery = useQuery({
    queryKey: ["order-client-materials", id],
    queryFn: () => apiClient.request<{ data: ClientMaterialReceiptItem[] }>(
      `/orders/${encodeURIComponent(id)}/client-materials`,
    ),
    enabled: Boolean(id) && canReadClientMaterials,
  });
  const clientMaterialMutation = useMutation({
    mutationFn: () => apiClient.request(`/orders/${encodeURIComponent(id)}/client-materials`, {
      method: "POST",
      body: JSON.stringify({
        itemName: clientMaterialName.trim(),
        quantity: clientMaterialQty.trim(),
        unit: clientMaterialUnit.trim(),
        ...(clientMaterialNotes.trim() ? { conditionNotes: clientMaterialNotes.trim() } : {}),
      }),
    }),
    onSuccess: async () => {
      setClientMaterialName("");
      setClientMaterialQty("");
      setClientMaterialUnit("");
      setClientMaterialNotes("");
      showSuccessToast(text("toastStockSaved"));
      await queryClient.invalidateQueries({ queryKey: ["order-client-materials", id] });
    },
  });
  const updateDraftMutation = useMutation({
    mutationFn: () => apiClient.request(`/orders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        category: order?.category,
        paymentTerms: draftPaymentTerms,
        depositGate: draftDepositGate,
        deliveryDeadline: draftDeadline ? `${draftDeadline}T00:00:00.000Z` : null,
        lines: draftLines,
      }),
    }),
    onSuccess: async () => {
      showSuccessToast(text("toastWorkflowUpdated"));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", id] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["order-quotation", id] }),
      ]);
      setEditDraftOpen(false);
      setDraftMessage(text("draftUpdated"));
      showSuccessToast(text("draftUpdated"));
    },
  });
  const canLinkDepartmentOrders = order?.category === "PRINTING" || order?.category === "GARMENT";
  const linkCandidatesQuery = useQuery({
    queryKey: ["order-link-candidates", id],
    queryFn: () => apiClient.request<{ data: LinkCandidate[] }>(
      `/orders/${encodeURIComponent(id)}/link-candidates`,
    ),
    enabled: Boolean(id) && canManageLinks && canLinkDepartmentOrders,
  });

  const linkOrderMutation = useMutation({
    mutationFn: (linkedOrderId: string) => apiClient.request<OrderLinkResponse>(
      `/orders/${encodeURIComponent(id)}/links`,
      { method: "POST", body: JSON.stringify({ linkedOrderId }) },
    ),
    onSuccess: async () => {
      showSuccessToast(text("toastWorkflowUpdated"));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", id] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["order-link-candidates", id] }),
      ]);
      setSelectedLinkedOrderId("");
    },
  });

  const actionMutation = useMutation({
    mutationFn: (action: OrderWorkflowAction) => {
      const body = {
        ...(actionNotes.trim() ? { notes: actionNotes.trim() } : {}),
        ...(action === "assign_designer" && selectedDesignerId ? { designerId: selectedDesignerId } : {}),
        ...(approvalChannel ? { channel: approvalChannel } : {}),
        ...(approvalClientContact.trim() ? { clientContact: approvalClientContact.trim() } : {}),
        ...(approvalDecision ? { decision: approvalDecision } : {}),
        ...(action === "record_sample_decision" && approvalDecision === "CHANGES_REQUESTED" && reopenDesign
          ? { reopenDesign: true }
          : {}),
        ...(selectedAttachmentIds.length ? { attachmentIds: selectedAttachmentIds } : {}),
      };
      return apiClient.request<WorkflowActionResponse>(
        `/orders/${encodeURIComponent(id)}/actions/${action}`,
        { method: "POST", body: JSON.stringify(body) },
      );
    },
    onSuccess: async () => {
      showSuccessToast(text("toastWorkflowUpdated"));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", id] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["design-queue"] }),
        queryClient.invalidateQueries({ queryKey: ["production-tickets"] }),
        queryClient.invalidateQueries({ queryKey: ["production-output-tickets"] }),
      ]);
      setSelectedAction(null);
      setConfirmOpen(false);
      setActionNotes("");
      setSelectedDesignerId("");
      setApprovalChannel("");
      setApprovalClientContact("");
      setApprovalDecision("");
      setReopenDesign(false);
      setSelectedAttachmentIds([]);
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async ({ kind, file }: { kind: "PROOF" | "SOURCE" | "APPROVAL_ATTACHMENT"; file: File }) => {
      const mimeType = file.type || (
        file.name.toLowerCase().endsWith(".pdf")
          ? "application/pdf"
          : /\.(jpe?g)$/i.test(file.name)
            ? "image/jpeg"
            : /\.png$/i.test(file.name)
              ? "image/png"
              : "application/octet-stream"
      );
      return apiClient.request<{ data: OrderFileMetadata }>(
        `/design/orders/${encodeURIComponent(id)}/files/${kind}`,
        {
          method: "POST",
          headers: {
            "Content-Type": mimeType,
            "X-File-Name": encodeURIComponent(file.name),
          },
          body: file,
        },
      );
    },
    onSuccess: async (_result, variables) => {
      showSuccessToast(text("toastWorkflowUpdated"));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", id] }),
        queryClient.invalidateQueries({ queryKey: ["design-queue"] }),
      ]);
      if (variables.kind === "PROOF") setProofFile(null);
      if (variables.kind === "SOURCE") setSourceFile(null);
      if (variables.kind === "APPROVAL_ATTACHMENT") setApprovalEvidenceFile(null);
    },
  });

  const activeStepStatus = useMemo(() => {
    if (order?.status !== "ON_HOLD") return order?.status ?? "PENDING_REVIEW";
    const holdEvent = [...(orderQuery.data?.timeline ?? [])]
      .reverse()
      .find((entry) => entry.toStatus === "ON_HOLD" && entry.fromStatus);
    return holdEvent?.fromStatus ?? "PENDING_REVIEW";
  }, [order?.status, orderQuery.data?.timeline]);

  const activeStepIndex = lifecycleStatuses.indexOf(activeStepStatus as (typeof lifecycleStatuses)[number]);
  const canReadFinancial = order?.totalAmount !== undefined;
  const errorMessage = orderQuery.error instanceof ApiError
    ? orderQuery.error.message
    : orderQuery.error
      ? text("loadFailed")
      : null;
  const mutationError = actionMutation.error instanceof ApiError
    ? actionMutation.error.message
    : actionMutation.error instanceof Error
      ? actionMutation.error.message
      : null;
  const linkError = linkOrderMutation.error instanceof ApiError
    ? linkOrderMutation.error.message
    : linkOrderMutation.error instanceof Error
      ? linkOrderMutation.error.message
      : null;

  const isHighImpactAction = (action: OrderWorkflowAction | null) =>
    action === "cancel" ||
    action === "skip_sample" ||
    ((action === "record_design_decision" || action === "record_sample_decision") && approvalDecision === "REJECTED");

  function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAction) return;
    if (isHighImpactAction(selectedAction) && !confirmOpen) {
      setConfirmOpen(true);
      return;
    }
    actionMutation.mutate(selectedAction);
  }

  function openAction(action: OrderWorkflowAction) {
    setSelectedAction(action);
    setConfirmOpen(false);
    setActionNotes("");
    setSelectedDesignerId("");
    setApprovalChannel("");
    setApprovalClientContact("");
    setApprovalDecision("");
    setReopenDesign(false);
    setSelectedAttachmentIds([]);
    actionMutation.reset();
  }

  function submitOrderLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedLinkedOrderId) linkOrderMutation.mutate(selectedLinkedOrderId);
  }

  if (orderQuery.isPending) return <p className="state-message">{text("loading")}</p>;
  if (errorMessage || !order || !workflow || !orderQuery.data) {
    return (
      <div className="state-message state-error" role="alert">
        <p>{errorMessage ?? text("loadFailed")}</p>
        <button className="secondary-button" type="button" onClick={() => void orderQuery.refetch()}>
          {text("retry")}
        </button>
      </div>
    );
  }

  const timeline = orderQuery.data.timeline;
  const selectedActionOption = workflow.availableActions.find((item) => item.action === selectedAction);
  const designerOptions = designersQuery.data?.data ?? [];
  const isDesignerActionValid = selectedAction !== "assign_designer" || Boolean(selectedDesignerId);
  const isChannelValid = !selectedActionOption?.requiresChannel || Boolean(approvalChannel);
  const isDecisionValid = !selectedActionOption?.requiresDecision || Boolean(approvalDecision);
  const needsDecisionFeedback = selectedActionOption?.requiresDecision && approvalDecision !== "APPROVED";
  const isNotesValid = (
    !selectedActionOption?.requiresNotes ||
    (selectedAction === "record_design_decision" || selectedAction === "record_sample_decision"
      ? !needsDecisionFeedback || Boolean(actionNotes.trim())
      : Boolean(actionNotes.trim()))
  ) && (!needsDecisionFeedback || Boolean(actionNotes.trim()));

  const canAccessDesign = user?.permissions.includes("design:read") ?? false;
  const orderTabs: Array<{ id: OrderDetailTab; label: string }> = [
    { id: "overview", label: text("tabOverviewLabel") },
    { id: "materials", label: text("tabMaterialsLabel") },
    ...(canAccessDesign ? [{ id: "design" as const, label: text("tabDesignApprovalsLabel") }] : []),
    ...(canReadProduction ? [{ id: "production" as const, label: `${text("tabProductionLabel")}${productionTickets.length ? ` (${productionTickets.length})` : ""}` }] : []),
    ...(canAccessBilling ? [{ id: "billing" as const, label: text("tabBillingDeliveryLabel") }] : []),
    { id: "history", label: text("tabHistoryLabel") },
  ];

  const canUploadDesignFiles = canAccessDesign && order.status === "DESIGN_IN_PROGRESS";
  const canUploadApprovalEvidence = canAccessDesign &&
    (order.status === "AWAITING_DESIGN_APPROVAL" || order.status === "AWAITING_SAMPLE_APPROVAL");
  const uploadError = uploadMutation.error instanceof ApiError
    ? uploadMutation.error.message
    : uploadMutation.error instanceof Error
      ? uploadMutation.error.message
      : null;

  const forwardActions = workflow.availableActions.filter(
    (option) => option.action !== "hold" && option.action !== "cancel" && option.action !== "skip_sample",
  );
  const secondaryWorkflowActions = workflow.availableActions.filter(
    (option) => option.action === "hold" || option.action === "cancel" || option.action === "skip_sample",
  );

  function handleOrderTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    let nextIndex: number;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % orderTabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + orderTabs.length) % orderTabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = orderTabs.length - 1;
    else return;

    event.preventDefault();
    setActiveOrderTab(orderTabs[nextIndex].id);
    orderTabRefs.current[nextIndex]?.focus();
  }

  return (
    <div className="page-stack order-detail-page">
      <PageHeader
        backTo={user?.role === "DESIGNER" ? "/design-queue" : user?.role === "ACCOUNTANT" ? "/billing" : "/orders"}
        backLabel={user?.role === "DESIGNER" ? text("designQueue") : user?.role === "ACCOUNTANT" ? text("billing") : text("backToOrders")}
        title={`${order.orderNumber}${order.title ? ` — ${order.title}` : ""}`}
        subtitle={`${order.client.name} · ${text(order.category === "PRINTING" ? "printing" : order.category === "GARMENT" ? "garmentCategory" : "multiItem")}`}
        secondaryActions={(
          <>
            <StatusBadge label={text(statusTranslationKeys[order.status] ?? "status")} />
            {order.priority && order.priority !== "NORMAL" && (
              <StatusBadge label={text(order.priority === "URGENT" ? "priorityUrgent" : "priorityHigh")} />
            )}
            {order.status === "PENDING_REVIEW" && canCreateOrders && canReadQuotation && (
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setDraftPaymentTerms((order.paymentTerms as typeof draftPaymentTerms) ?? "FULL_UPFRONT");
                  setDraftDepositGate((order.depositGate as typeof draftDepositGate) ?? "BEFORE_PRODUCTION");
                  setDraftDeadline(order.deliveryDeadline ? order.deliveryDeadline.slice(0, 10) : "");
                  setDraftLines(
                    order.lines.map((line) => ({
                      itemType: line.itemType === "GARMENT" ? "GARMENT" : "PRINT",
                      description: line.description,
                      quantity: line.quantity,
                      unit: line.unit,
                      unitPrice: line.unitPrice ?? "0.00",
                      subtotalAmount: line.subtotalAmount ?? "0.00",
                      vatAmount: line.vatAmount ?? "0.00",
                      withholdingTaxAmount: line.withholdingTaxAmount ?? "0.00",
                      specification: line.specification ?? (
                        line.itemType === "GARMENT"
                          ? { type: "GARMENT", sizeQuantities: { S: "0", M: "0", L: "0", XL: "0", "2XL": "0", "3XL": "0" } }
                          : { type: "PRINT", width: "1", height: "1", dimensionUnit: "CM", substrate: "Vinyl" }
                      ),
                    })),
                  );
                  setDraftMessage("");
                  updateDraftMutation.reset();
                  setEditDraftOpen(true);
                }}
              >
                <Pencil size={15} /> {text("editDraft")}
              </button>
            )}
            {canReadQuotation && (
              <button className="secondary-button" type="button" onClick={() => setQuotationOpen(true)}>
                <Printer size={15} /> {text("printQuotation")}
              </button>
            )}
            {canCreateOrders && (
              <button
                className="secondary-button"
                type="button"
                disabled={duplicateMutation.isPending}
                onClick={() => void duplicateMutation.mutate()}
              >
                <Copy size={15} /> {duplicateMutation.isPending ? text("duplicatingOrder") : text("duplicateOrder")}
              </button>
            )}
          </>
        )}
      />

      <div className="order-summary-strip">
        <span className="order-owner-summary">
          <UserRound size={15} />
          <span>{order.designer?.fullName ?? text("designerNotAssigned")}</span>
        </span>
        <span className="deadline-chip">
          {text("deadline")}: {order.deliveryDeadline ? formatDateForUser(order.deliveryDeadline, language, user?.preferences.calendarMode ?? "GREGORIAN") : "—"}
        </span>
      </div>

      {duplicateMutation.error && (
        <p className="inline-error" role="alert">
          {duplicateMutation.error instanceof ApiError ? duplicateMutation.error.message : text("saveFailed")}
        </p>
      )}
      {draftMessage && <p className="form-feedback success" role="status">{draftMessage}</p>}

      <NextActionCard
        eyebrow={text("nextStepTitle")}
        stageLabel={text(statusTranslationKeys[order.status] ?? "status")}
        ownerLabel={text("ownerRoleLabel")}
        ownerValue={text(ownerKeyForStatus(order.status, order.category))}
        primaryAction={forwardActions.length > 0 ? (
          <>
            {forwardActions.map((option) => (
              <button
                key={option.action}
                type="button"
                className="primary-button"
                disabled={actionMutation.isPending}
                onClick={() => openAction(option.action)}
              >
                {text(actionTranslationKeys[option.action])}
              </button>
            ))}
          </>
        ) : undefined}
        secondaryActions={secondaryWorkflowActions.length > 0 ? (
          <>
            {secondaryWorkflowActions.map((option) => (
              <button
                key={option.action}
                type="button"
                className={option.action === "cancel" ? "secondary-button workflow-danger-button" : "secondary-button"}
                disabled={actionMutation.isPending}
                onClick={() => openAction(option.action)}
              >
                {text(actionTranslationKeys[option.action])}
              </button>
            ))}
          </>
        ) : undefined}
        blocker={workflow.blockers.length > 0 ? (
          <div className="page-stack" style={{ gap: "8px" }}>
            {workflow.blockers.map((blocker) => (
              <BlockerNotice
                key={blocker.code}
                reason={text(blockerTranslationKeys[blocker.code] ?? "workflowPendingDependency")}
                resolverLabel={text("resolvedByLabel")}
                resolvedByText={blockerResolverKey[blocker.code] ? text(blockerResolverKey[blocker.code]) : undefined}
              />
            ))}
          </div>
        ) : undefined}
      />

      <section className="content-card">
        <ol className="lifecycle-stepper" aria-label={text("lifecycleProgress")}>
          {lifecycleStatuses.map((status, index) => {
            const isComplete = activeStepIndex >= 0 && index < activeStepIndex;
            const isCurrent = status === activeStepStatus;
            return (
              <li className={isComplete ? "step-complete" : isCurrent ? "step-current" : "step-future"} key={status}>
                <span className="lifecycle-step-marker">{isComplete ? <CheckCircle2 size={13} /> : index + 1}</span>
                <span className="lifecycle-step-label">{text(statusTranslationKeys[status])}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="order-section-tabs" role="tablist" aria-label={text("orderWorkflow")}>
        {orderTabs.map((tab, index) => (
          <button
            className={`order-section-tab${activeOrderTab === tab.id ? " active" : ""}`}
            id={`order-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeOrderTab === tab.id}
            aria-controls="order-panel"
            tabIndex={activeOrderTab === tab.id ? 0 : -1}
            key={tab.id}
            ref={(element) => { orderTabRefs.current[index] = element; }}
            onClick={() => setActiveOrderTab(tab.id)}
            onKeyDown={(event) => handleOrderTabKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="order-section-panel" id="order-panel" role="tabpanel" aria-labelledby={`order-tab-${activeOrderTab}`} tabIndex={0}>
        {activeOrderTab === "overview" && (
          <div className="page-stack">
            <section className="content-card">
              <div className="card-heading">
                <div>
                  <h3>{text("lineItems")}</h3>
                  <p>{text(order.category === "PRINTING" ? "printing" : order.category === "GARMENT" ? "garmentCategory" : "multiItem")}</p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{text("description")}</th>
                      <th>{text("itemType")}</th>
                      <th>{text("quantity")}</th>
                      {canReadFinancial && <><th>{text("unitPrice")}</th><th>{text("subtotal")}</th></>}
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((line) => (
                      <tr key={line.id}>
                        <td>
                          <strong>{line.description}</strong>
                          {line.specification?.type === "PRINT" && (
                            <small className="order-line-specification">
                              {text("dimensions")}: {line.specification.width} × {line.specification.height} {line.specification.dimensionUnit} · {line.specification.substrate}
                            </small>
                          )}
                          {line.specification?.type === "GARMENT" && (
                            <small className="order-line-specification">
                              {garmentSizesSummary(line.specification.sizeQuantities, text)}
                            </small>
                          )}
                        </td>
                        <td>{line.itemType}</td>
                        <td>{line.quantity} {line.unit}</td>
                        {canReadFinancial && <><td>{line.unitPrice ?? "—"}</td><td>{line.subtotalAmount ?? "—"}</td></>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="detail-columns">
              {canReadFinancial && (
                <section className="content-card financial-card">
                  <div className="card-heading"><h3>{text("financialSummary")}</h3></div>
                  <dl className="financial-list">
                    <div><dt>{text("total")}</dt><dd>{order.totalAmount} ETB</dd></div>
                    <div><dt>{text("paymentTerms")}</dt><dd>{order.paymentTerms?.replace(/_/g, " ") ?? "—"}</dd></div>
                    <div><dt>{text("paymentStatus")}</dt><dd>{order.paymentStatus?.replace(/_/g, " ") ?? "—"}</dd></div>
                  </dl>
                </section>
              )}

              <section className="content-card linked-work-card">
                <div className="card-heading"><h3>{text("linkedWork")}</h3></div>
                {order.linkedOrders.length ? (
                  <div className="linked-order-list">
                    {order.linkedOrders.map((linkedOrder) => (
                      <Link className="linked-order-card" to={`/orders/${encodeURIComponent(linkedOrder.id)}`} key={linkedOrder.id}>
                        <span className="linked-order-icon"><Link2 size={16} /></span>
                        <span>
                          <strong>{linkedOrder.orderNumber}</strong>
                          <small>{text(linkedOrder.category === "PRINTING" ? "printing" : "garmentCategory")} · {text(statusTranslationKeys[linkedOrder.status] ?? "status")}</small>
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="state-message">{text("noLinkedOrders")}</p>
                )}

                {canManageLinks && canLinkDepartmentOrders && (
                  <form className="linked-order-form" onSubmit={submitOrderLink}>
                    <label>
                      <span>{text("linkDepartmentOrder")}</span>
                      <select
                        required
                        value={selectedLinkedOrderId}
                        onChange={(event) => setSelectedLinkedOrderId(event.target.value)}
                        disabled={linkCandidatesQuery.isPending || !linkCandidatesQuery.data?.data.length || linkOrderMutation.isPending}
                      >
                        <option value="">{text("selectLinkedOrder")}</option>
                        {linkCandidatesQuery.data?.data.map((candidate) => (
                          <option value={candidate.id} key={candidate.id}>
                            {candidate.orderNumber} · {text(candidate.category === "PRINTING" ? "printing" : "garmentCategory")}
                          </option>
                        ))}
                      </select>
                    </label>
                    {linkError && <p className="inline-error" role="alert">{linkError}</p>}
                    <button
                      className="secondary-button"
                      type="submit"
                      disabled={!selectedLinkedOrderId || linkOrderMutation.isPending}
                    >
                      {linkOrderMutation.isPending ? text("linkingOrder") : text("linkOrder")}
                    </button>
                  </form>
                )}
              </section>
            </div>
          </div>
        )}

        {activeOrderTab === "materials" && (
          <div className="page-stack">
            <section className="content-card">
              <div className="card-heading">
                <div><h3>{text("materialUsageTitle")}</h3></div>
                <StatusBadge label={text("materialSourceTaza")} tone="amber" icon="clock" />
              </div>
              {orderQuery.data?.materialSummary && orderQuery.data.materialSummary.length > 0 ? (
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
                      {orderQuery.data.materialSummary.map((item) => (
                        <tr key={item.itemId}>
                          <td><strong>{item.itemName}</strong></td>
                          <td>{item.plannedQuantity} {item.unit}</td>
                          <td>{item.actualUsedQuantity} {item.unit}</td>
                          <td>{item.returnedQuantity} {item.unit}</td>
                          <td>{item.varianceQuantity} {item.unit}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="state-message">{text("noMassTickets")}</p>
              )}
            </section>

            {canReadClientMaterials && (
              <section className="content-card client-materials-card">
                <div className="card-heading">
                  <div>
                    <h3>{text("clientMaterials")}</h3>
                    <p>{text("clientMaterialsHelp")}</p>
                  </div>
                  <StatusBadge label={text("materialSourceClient")} tone="neutral" icon="none" />
                </div>
                {canRecordClientMaterials && order.status !== "CANCELLED" && (
                  <form
                    className="form-grid"
                    onSubmit={(event) => {
                      event.preventDefault();
                      clientMaterialMutation.mutate();
                    }}
                  >
                    <label>
                      <span>{text("materialItemName")}</span>
                      <input required maxLength={160} value={clientMaterialName} onChange={(event) => setClientMaterialName(event.target.value)} />
                    </label>
                    <label>
                      <span>{text("quantity")}</span>
                      <input required type="number" min="0.001" step="0.001" value={clientMaterialQty} onChange={(event) => setClientMaterialQty(event.target.value)} />
                    </label>
                    <label>
                      <span>{text("unit")}</span>
                      <input required maxLength={24} value={clientMaterialUnit} onChange={(event) => setClientMaterialUnit(event.target.value)} />
                    </label>
                    <label>
                      <span>{text("conditionNotes")}</span>
                      <input maxLength={500} value={clientMaterialNotes} onChange={(event) => setClientMaterialNotes(event.target.value)} />
                    </label>
                    <div className="form-actions">
                      <button className="secondary-button" type="submit" disabled={clientMaterialMutation.isPending}>
                        {clientMaterialMutation.isPending ? text("saving") : text("recordClientMaterial")}
                      </button>
                    </div>
                  </form>
                )}
                {clientMaterialMutation.error && (
                  <p className="inline-error" role="alert">
                    {clientMaterialMutation.error instanceof ApiError ? clientMaterialMutation.error.message : text("saveFailed")}
                  </p>
                )}
                {clientMaterialsQuery.isPending ? (
                  <p className="form-note">{text("loading")}</p>
                ) : clientMaterialsQuery.data?.data.length ? (
                  <div className="client-materials-list">
                    {clientMaterialsQuery.data.data.map((entry) => (
                      <div className="client-material-item" key={entry.id}>
                        <div>
                          <strong>{entry.itemName} · {entry.quantity} {entry.unit}</strong>
                          {entry.conditionNotes && <small>{entry.conditionNotes}</small>}
                          <small>{entry.receivedBy.fullName} · {formatDateForUser(entry.receivedAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="form-note">{text("noClientMaterials")}</p>
                )}
              </section>
            )}
          </div>
        )}

        {canAccessDesign && activeOrderTab === "design" && (
          <div className="page-stack">
            <section className="content-card design-files-section">
              <div className="card-heading">
                <div>
                  <h3>{text("proofFiles")}</h3>
                  <p>{text("designRevisions")}: {order.designRevisions} · {text("sampleRevisions")}: {order.sampleRevisions}</p>
                </div>
              </div>
              {canUploadDesignFiles && (
                <div className="file-upload-grid">
                  <form className="file-upload-form" onSubmit={(event) => {
                    event.preventDefault();
                    if (proofFile) uploadMutation.mutate({ kind: "PROOF", file: proofFile });
                  }}>
                    <label className="workflow-field">
                      <span>{text("uploadProof")}</span>
                      <input type="file" accept=".jpg,.jpeg,.png,.pdf" onClick={(event) => { event.currentTarget.value = ""; }} onChange={(event) => setProofFile(event.target.files?.[0] ?? null)} />
                      <small>{text("proofFileFormats")}</small>
                    </label>
                    <button className="secondary-button" type="submit" disabled={!proofFile || uploadMutation.isPending}>
                      {uploadMutation.isPending ? text("uploadingFile") : text("uploadProof")}
                    </button>
                  </form>
                  <form className="file-upload-form" onSubmit={(event) => {
                    event.preventDefault();
                    if (sourceFile) uploadMutation.mutate({ kind: "SOURCE", file: sourceFile });
                  }}>
                    <label className="workflow-field">
                      <span>{text("uploadSource")}</span>
                      <input type="file" accept=".ai,.psd,.cdr" onClick={(event) => { event.currentTarget.value = ""; }} onChange={(event) => setSourceFile(event.target.files?.[0] ?? null)} />
                      <small>{text("sourceFileFormats")}</small>
                    </label>
                    <button className="secondary-button" type="submit" disabled={!sourceFile || uploadMutation.isPending}>
                      {uploadMutation.isPending ? text("uploadingFile") : text("uploadSource")}
                    </button>
                  </form>
                </div>
              )}
              {canUploadApprovalEvidence && (
                <form className="file-upload-form approval-evidence-form" onSubmit={(event) => {
                  event.preventDefault();
                  if (approvalEvidenceFile) uploadMutation.mutate({ kind: "APPROVAL_ATTACHMENT", file: approvalEvidenceFile });
                }}>
                  <label className="workflow-field">
                    <span>{text("approvalAttachment")}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.pdf" onClick={(event) => { event.currentTarget.value = ""; }} onChange={(event) => setApprovalEvidenceFile(event.target.files?.[0] ?? null)} />
                    <small>{text("proofFileFormats")}</small>
                  </label>
                  <button className="secondary-button" type="submit" disabled={!approvalEvidenceFile || uploadMutation.isPending}>
                    {uploadMutation.isPending ? text("uploadingFile") : text("approvalAttachment")}
                  </button>
                </form>
              )}
              {uploadError && <p className="form-error" role="alert">{uploadError}</p>}
              {designFiles.length ? (
                <div className="design-file-grid">
                  {designFiles.map((file) => <PrivateFileCard file={file} language={language} key={file.id} />)}
                </div>
              ) : (
                <p className="state-message">{text("noDesignFiles")}</p>
              )}
            </section>

            <section className="content-card approval-history-section">
              <div className="card-heading"><h3>{text("approvalHistory")}</h3></div>
              {approvals.length ? (
                <div className="approval-history-list">
                  {approvals.map((approval) => (
                    <article className="approval-history-item" key={approval.id}>
                      <div className="approval-history-heading">
                        <div>
                          <strong>{text(approval.type === "DESIGN" ? "designApprovalRecord" : "sampleApprovalRecord")}</strong>
                          <small>
                            {text(approvalChannelTranslationKeys[approval.channel])} · {text("approvalRevision")} {approval.revision} · {approval.loggedBy}
                            {approval.clientContact ? ` · ${approval.clientContact}` : ""}
                          </small>
                        </div>
                        <StatusBadge
                          label={approval.decision ? text(approvalDecisionTranslationKeys[approval.decision]) : text("pendingApproval")}
                          tone={approval.decision === "APPROVED" ? "emerald" : approval.decision === "REJECTED" ? "crimson" : "amber"}
                        />
                      </div>
                      {approval.isStalled && <p className="approval-warning">{text("approvalStalled")}</p>}
                      {approval.dispatchNotes && <p>{text("approvalDispatchNotes")}: {approval.dispatchNotes}</p>}
                      {approval.decisionNotes && <p>{text("approvalNotes")}: {approval.decisionNotes}</p>}
                      <small className="approval-history-date">
                        {formatDateForUser(approval.dispatchedAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}
                        {approval.decidedBy ? ` · ${approval.decidedBy}` : ""}
                      </small>
                      <div className="design-file-grid approval-file-grid">
                        {approval.proof && <PrivateFileCard file={approval.proof} language={language} key={approval.proof.id} />}
                        {approval.attachments.map((file) => <PrivateFileCard file={file} language={language} key={file.id} />)}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="state-message">{text("noApprovalHistory")}</p>
              )}
            </section>
          </div>
        )}

        {canReadProduction && activeOrderTab === "production" && (
          <section className="content-card">
            <div className="card-heading"><h3>{text("tabProductionLabel")}</h3></div>
            {productionTickets.length ? (
              <div className="order-production-grid">
                {productionTickets.map((ticket) => {
                  const produced = ticket.outputs.reduce((s, o) => s + Number(o.goodQuantity), 0);
                  return (
                    <article className="order-production-card" key={ticket.id}>
                      <div className="order-production-card-head">
                        <strong>{ticket.kind} · {ticket.floorScope}</strong>
                        <StatusBadge label={ticket.status.replace(/_/g, " ")} />
                      </div>
                      <small>{ticket.orderLine.description} · {produced} / {ticket.targetQuantity} {ticket.orderLine.unit}</small>
                      <small>{text("assignedWorker")}: {ticket.assignedTo?.fullName ?? text("unassigned")}</small>
                      {ticket.pauseReason && <small className="danger-text">{ticket.pauseReason}</small>}
                      <Link className="secondary-button" to={`/floor-tickets/${encodeURIComponent(ticket.id)}`}>
                        {text("openActionLabel")} <ArrowUpRight size={14} />
                      </Link>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="state-message">{text("noProductionTickets")}</p>
            )}
          </section>
        )}

        {canAccessBilling && activeOrderTab === "billing" && (
          <div className="page-stack">
            <section className="content-card">
              <div className="card-heading">
                <h3>{text("financialSummary")}</h3>
                <div className="inventory-row-actions">
                  {canReadQuotation && (
                    <button className="secondary-button" type="button" onClick={() => setQuotationOpen(true)}>
                      <Printer size={15} /> {text("printQuotation")}
                    </button>
                  )}
                  <Link className="primary-button" to="/billing">
                    {text("billingOpenPageLabel")} <ArrowUpRight size={15} />
                  </Link>
                </div>
              </div>
              <dl className="financial-list">
                <div><dt>{text("total")}</dt><dd>{order.totalAmount} ETB</dd></div>
                <div><dt>{text("paymentTerms")}</dt><dd>{order.paymentTerms?.replace(/_/g, " ") ?? "—"}</dd></div>
                <div><dt>{text("paymentStatus")}</dt><dd>{order.paymentStatus?.replace(/_/g, " ") ?? "—"}</dd></div>
              </dl>
            </section>

            {orderBillingQuery.isPending ? (
              <section className="content-card state-message" role="status">{text("loading")}</section>
            ) : orderBillingQuery.error ? (
              <section className="content-card state-message state-error" role="alert">
                <p>{text("loadFailed")}</p>
                <button className="secondary-button" type="button" onClick={() => void orderBillingQuery.refetch()}>
                  {text("retry")}
                </button>
              </section>
            ) : (() => {
              const billingData = orderBillingQuery.data?.data;
              const orderInvoices = billingData?.invoices.filter((inv) => inv.orderId === order.id) ?? [];
              const billingOrder = billingData?.orders.find((o) => o.id === order.id);
              const deliveries = billingOrder?.deliveries ?? [];
              const credits = billingOrder?.creditAuthorizations ?? [];
              return (
                <>
                  <section className="content-card">
                    <div className="card-heading"><h3>{text("totalInvoiced")} ({orderInvoices.length})</h3></div>
                    {orderInvoices.length ? (
                      <div className="table-scroll">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>{text("invoiceNumber")}</th>
                              <th>{text("invoiceKind")}</th>
                              <th>{text("total")}</th>
                              <th>{text("balanceDue")}</th>
                              <th>{text("issuedAt")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {orderInvoices.map((inv) => (
                              <tr key={inv.id}>
                                <td><strong>{inv.invoiceNumber}</strong></td>
                                <td><StatusBadge label={inv.kind} tone="slate" /></td>
                                <td>{inv.amount} ETB</td>
                                <td>{inv.balanceDue} ETB</td>
                                <td>{formatDateForUser(inv.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN")}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : <p className="state-message">{text("noInvoicesForOrder")}</p>}
                  </section>

                  <section className="content-card">
                    <div className="card-heading"><h3>{text("deliveriesSectionLabel")} ({deliveries.length})</h3></div>
                    {deliveries.length ? (
                      <div className="compact-action-list">
                        {deliveries.map((del) => (
                          <div className="billing-draft-row" key={del.id}>
                            <div>
                              <strong>{del.recipientName}{del.recipientPhone ? ` · ${del.recipientPhone}` : ""}</strong>
                              <small className="table-subline">
                                {formatDateForUser(del.deliveredAt ?? del.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN")}
                              </small>
                            </div>
                            <StatusBadge
                              label={del.status}
                              tone={del.status === "DELIVERED" ? "emerald" : del.status === "CANCELLED" ? "crimson" : "amber"}
                            />
                          </div>
                        ))}
                      </div>
                    ) : <p className="state-message">{text("noDeliveriesForOrder")}</p>}
                  </section>

                  {credits.length > 0 && (
                    <section className="content-card">
                      <div className="card-heading"><h3>{text("creditSectionLabel")} ({credits.length})</h3></div>
                      <div className="compact-action-list">
                        {credits.map((credit) => (
                          <div className="billing-draft-row" key={credit.id}>
                            <div>
                              <strong>{credit.amount} ETB · {credit.authorizedBy}</strong>
                              <small className="table-subline">{credit.reason}</small>
                            </div>
                            <small>{formatDateForUser(credit.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN")}</small>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {activeOrderTab === "history" && (
          <section className="content-card">
            <div className="card-heading"><h3>{text("orderTimeline")}</h3></div>
            {timeline.length ? (
              <ol className="timeline">
                {timeline.map((entry) => (
                  <li key={entry.id}>
                    <span className="timeline-marker"><Clock3 size={15} /></span>
                    <div>
                      <strong>{entry.action.replace(/_/g, " ")}</strong>
                      <p>
                        {entry.fromStatus ? `${text(statusTranslationKeys[entry.fromStatus] ?? "status")} → ` : ""}
                        {text(statusTranslationKeys[entry.toStatus] ?? "status")}
                      </p>
                      {entry.notes && <p>{entry.notes}</p>}
                      <small>{entry.changedBy} · {formatDateForUser(entry.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</small>
                    </div>
                  </li>
                ))}
              </ol>
            ) : <p className="state-message">{text("noHistory")}</p>}
          </section>
        )}
      </div>

      <ActionDrawer
        open={Boolean(selectedAction && selectedActionOption)}
        title={selectedAction ? text(actionTranslationKeys[selectedAction]) : ""}
        subtitle={order.orderNumber}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setSelectedAction(null)}
      >
        {selectedAction && selectedActionOption && (
          <form className="page-stack" onSubmit={submitAction}>
            {selectedActionOption.requiresDesigner && (
              <label className="workflow-field">
                <span>{text("selectDesigner")}</span>
                <select value={selectedDesignerId} onChange={(event) => setSelectedDesignerId(event.target.value)} required disabled={designersQuery.isPending || designerOptions.length === 0}>
                  <option value="">{text("selectDesigner")}</option>
                  {designerOptions.map((designer) => <option value={designer.id} key={designer.id}>{designer.fullName}</option>)}
                </select>
              </label>
            )}
            {selectedActionOption.requiresChannel && (
              <label className="workflow-field">
                <span>{text("approvalChannel")} · {text("required")}</span>
                <select value={approvalChannel} onChange={(event) => setApprovalChannel(event.target.value)} required>
                  <option value="">{text("approvalChannel")}</option>
                  {Object.entries(approvalChannelTranslationKeys).map(([channel, key]) => (
                    <option value={channel} key={channel}>{text(key)}</option>
                  ))}
                </select>
              </label>
            )}
            {selectedActionOption.requiresDecision && (
              <label className="workflow-field">
                <span>{text("approvalDecision")} · {text("required")}</span>
                <select value={approvalDecision} onChange={(event) => {
                  const val = event.target.value;
                  setApprovalDecision(val);
                  if (val !== "CHANGES_REQUESTED") setReopenDesign(false);
                }} required>
                  <option value="">{text("approvalDecision")}</option>
                  {Object.entries(approvalDecisionTranslationKeys).map(([decision, key]) => (
                    <option value={decision} key={decision}>{text(key)}</option>
                  ))}
                </select>
              </label>
            )}
            {(selectedActionOption.requiresChannel || selectedActionOption.requiresDecision) && (
              <label className="workflow-field">
                <span>{text("approvalClientContact")}</span>
                <input maxLength={160} value={approvalClientContact} onChange={(event) => setApprovalClientContact(event.target.value)} />
              </label>
            )}
            {selectedAction === "record_sample_decision" && approvalDecision === "CHANGES_REQUESTED" && (
              <label className="checkbox-field">
                <input type="checkbox" checked={reopenDesign} onChange={(event) => setReopenDesign(event.target.checked)} />
                <span>{text("reopenDesignOnSampleChanges")}</span>
              </label>
            )}
            {selectedActionOption.requiresDecision && designFiles.some((file) => file.kind === "APPROVAL_ATTACHMENT") && (
              <fieldset className="workflow-field approval-attachment-select">
                <legend>{text("approvalAttachment")}</legend>
                {designFiles.filter((file) => file.kind === "APPROVAL_ATTACHMENT").map((file) => (
                  <label className="checkbox-field" key={file.id}>
                    <input type="checkbox" checked={selectedAttachmentIds.includes(file.id)} onChange={(event) => setSelectedAttachmentIds((current) => event.target.checked ? [...current, file.id] : current.filter((fid) => fid !== file.id))} />
                    <span>{file.originalName}</span>
                  </label>
                ))}
              </fieldset>
            )}
            <label className="workflow-field">
              <span>
                {selectedActionOption.requiresDecision ? text("approvalNotes") : text("actionNotes")}
                {selectedActionOption.requiresNotes || needsDecisionFeedback ? ` · ${text("required")}` : ` · ${text("optional")}`}
              </span>
              <textarea value={actionNotes} onChange={(event) => setActionNotes(event.target.value)} rows={3} maxLength={1000} required={selectedActionOption.requiresNotes || Boolean(needsDecisionFeedback)} placeholder={text("actionNotesPlaceholder")} />
            </label>
            {mutationError && (
              actionMutation.error instanceof ApiError && actionMutation.error.code === "ACTIVE_JOB_IN_PROGRESS" ? (
                <BlockerNotice
                  reason={mutationError}
                  action={user?.role === "DESIGNER" ? (
                    <Link className="secondary-button" to="/design-queue">{text("openActiveJobBtn")}</Link>
                  ) : undefined}
                />
              ) : (
                <p className="form-error" role="alert">{mutationError}</p>
              )
            )}
            <div className="form-actions">
              <button className="secondary-button" type="button" onClick={() => setSelectedAction(null)} disabled={actionMutation.isPending}>{text("cancel")}</button>
              <button className={selectedAction === "cancel" ? "secondary-button workflow-danger-button" : "primary-button"} type="submit" disabled={actionMutation.isPending || !isNotesValid || !isDesignerActionValid || !isChannelValid || !isDecisionValid || (selectedAction === "assign_designer" && designersQuery.isPending)}>
                {actionMutation.isPending ? text("saving") : text("confirmAction")}
              </button>
            </div>
          </form>
        )}
      </ActionDrawer>

      <ConfirmDialog
        open={confirmOpen}
        title={text("confirmActionTitle")}
        description={text("confirmDangerWarning")}
        confirmLabel={text("confirmAction")}
        cancelLabel={text("cancel")}
        busy={actionMutation.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          if (selectedAction) actionMutation.mutate(selectedAction);
        }}
      />

      <ActionDrawer
        open={editDraftOpen && order.status === "PENDING_REVIEW" && canCreateOrders && canReadQuotation}
        title={text("editDraft")}
        subtitle={text("autoCalcSubtotalHint")}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setEditDraftOpen(false)}
      >
        <form className="page-stack" onSubmit={(event) => { event.preventDefault(); updateDraftMutation.mutate(); }}>
          <div className="form-grid">
            <label>
              <span>{text("paymentTerms")}</span>
              <select value={draftPaymentTerms} onChange={(event) => setDraftPaymentTerms(event.target.value as typeof draftPaymentTerms)}>
                <option value="FULL_UPFRONT">{text("fullUpfront")}</option>
                <option value="DEPOSIT">{text("deposit")}</option>
                <option value="ON_DELIVERY">{text("onDelivery")}</option>
                <option value="CREDIT">{text("credit")}</option>
              </select>
            </label>
            <label>
              <span>{text("depositGate")}</span>
              <select value={draftDepositGate} onChange={(event) => setDraftDepositGate(event.target.value as typeof draftDepositGate)}>
                <option value="BEFORE_DESIGN">{text("beforeDesign")}</option>
                <option value="BEFORE_PRODUCTION">{text("beforeProduction")}</option>
              </select>
            </label>
            <label>
              <span>{text("dueDate")}</span>
              <input type="date" value={draftDeadline} onChange={(event) => setDraftDeadline(event.target.value)} />
            </label>
          </div>
          {draftLines.map((line, index) => {
            const updateDraftLine = (patch: Partial<DraftLineEdit>) => {
              setDraftLines((current) => current.map((entry, idx) => {
                if (idx !== index) return entry;
                const merged = { ...entry, ...patch };
                if (
                  (patch.quantity !== undefined || patch.unitPrice !== undefined) &&
                  patch.subtotalAmount === undefined
                ) {
                  const subtotal = Math.max(0, Number(merged.quantity || 0)) * Math.max(0, Number(merged.unitPrice || 0));
                  return { ...merged, subtotalAmount: subtotal.toFixed(2) };
                }
                return merged;
              }));
            };
            const updateDraftGarmentSize = (size: GarmentSize, value: string) => {
              setDraftLines((current) => current.map((entry, idx) => {
                if (idx !== index || entry.specification.type !== "GARMENT") return entry;
                const sizeQuantities = { ...entry.specification.sizeQuantities, [size]: value };
                const qty = String(
                  garmentSizes.reduce((total, s) => total + Math.max(0, Number(sizeQuantities[s] || 0)), 0),
                );
                const subtotal = Number(qty) * Math.max(0, Number(entry.unitPrice || 0));
                return {
                  ...entry,
                  quantity: qty,
                  subtotalAmount: subtotal.toFixed(2),
                  specification: { type: "GARMENT", sizeQuantities },
                };
              }));
            };
            return (
              <div className="line-item-editor" key={index}>
                <div className="form-grid line-form-grid">
                  <label className="line-description">
                    <span>{text("description")}</span>
                    <input required maxLength={500} value={line.description} onChange={(event) => updateDraftLine({ description: event.target.value })} />
                  </label>
                  <label>
                    <span>{text("quantity")}</span>
                    <input required type="number" min={line.itemType === "GARMENT" ? "1" : "0.001"} step={line.itemType === "GARMENT" ? "1" : "0.001"} readOnly={line.itemType === "GARMENT"} value={line.quantity} onChange={(event) => updateDraftLine({ quantity: event.target.value })} />
                  </label>
                  <label>
                    <span>{text("unit")}</span>
                    <input required maxLength={24} readOnly={line.itemType === "GARMENT"} value={line.unit} onChange={(event) => updateDraftLine({ unit: event.target.value })} />
                  </label>
                  <label>
                    <span>{text("unitPrice")}</span>
                    <input required type="number" min="0" step="0.01" value={line.unitPrice} onChange={(event) => updateDraftLine({ unitPrice: event.target.value })} />
                  </label>
                  <label>
                    <span>{text("subtotal")}</span>
                    <input required type="number" min="0" step="0.01" value={line.subtotalAmount} onChange={(event) => updateDraftLine({ subtotalAmount: event.target.value })} />
                  </label>
                  <label>
                    <span>{text("vatAmount")}</span>
                    <input required type="number" min="0" step="0.01" value={line.vatAmount} onChange={(event) => updateDraftLine({ vatAmount: event.target.value })} />
                  </label>
                  <label>
                    <span>{text("withholdingAmount")}</span>
                    <input required type="number" min="0" step="0.01" value={line.withholdingTaxAmount} onChange={(event) => updateDraftLine({ withholdingTaxAmount: event.target.value })} />
                  </label>
                </div>
                {line.specification.type === "GARMENT" && (
                  <div className="garment-size-grid" style={{ marginTop: "10px" }}>
                    {garmentSizes.map((size) => (
                      <label key={size}>
                        <span>{text(garmentSizeLabels[size])}</span>
                        <input
                          required
                          type="number"
                          min="0"
                          step="1"
                          value={line.specification.type === "GARMENT" ? line.specification.sizeQuantities[size] : "0"}
                          onChange={(event) => updateDraftGarmentSize(size, event.target.value)}
                        />
                      </label>
                    ))}
                  </div>
                )}
                <div className="tax-toggle-row" style={{ marginTop: "10px" }}>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      const sub = Math.max(0, Number(line.subtotalAmount || 0));
                      updateDraftLine({ vatAmount: (sub * 0.15).toFixed(2) });
                    }}
                  >
                    15% VAT
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      const sub = Math.max(0, Number(line.subtotalAmount || 0));
                      updateDraftLine({ withholdingTaxAmount: (sub * 0.02).toFixed(2) });
                    }}
                  >
                    2% WHT
                  </button>
                </div>
              </div>
            );
          })}
          {(() => {
            const draftSub = draftLines.reduce((s, l) => s + Number(l.subtotalAmount || 0), 0);
            const draftVat = draftLines.reduce((s, l) => s + Number(l.vatAmount || 0), 0);
            const draftWht = draftLines.reduce((s, l) => s + Number(l.withholdingTaxAmount || 0), 0);
            const draftTotal = draftSub + draftVat - draftWht;
            return (
              <>
                <div className="quotation-totals">
                  <span>{text("subtotal")}: {draftSub.toFixed(2)} ETB</span>
                  <span>{text("vatAmount")}: {draftVat.toFixed(2)} ETB</span>
                  <span>{text("withholdingAmount")}: {draftWht.toFixed(2)} ETB</span>
                  <strong>{text("total")}: {draftTotal.toFixed(2)} ETB</strong>
                </div>
                {draftTotal < 0 && <p className="inline-error" role="alert">{text("negativeTotalError")}</p>}
              </>
            );
          })()}
          {updateDraftMutation.error && (
            <p className="inline-error" role="alert">
              {updateDraftMutation.error instanceof ApiError ? updateDraftMutation.error.message : text("saveFailed")}
            </p>
          )}
          <div className="form-actions">
            <button className="secondary-button" type="button" onClick={() => setEditDraftOpen(false)}>{text("cancel")}</button>
            <button
              className="primary-button"
              type="submit"
              disabled={
                updateDraftMutation.isPending ||
                draftLines.some((l) => Number(l.quantity || 0) <= 0) ||
                draftLines.reduce((s, l) => s + Number(l.subtotalAmount || 0) + Number(l.vatAmount || 0) - Number(l.withholdingTaxAmount || 0), 0) < 0
              }
            >
              {updateDraftMutation.isPending ? text("saving") : text("saveDraftChanges")}
            </button>
          </div>
        </form>
      </ActionDrawer>

      {quotationOpen && canReadQuotation && (
        <section className="quotation-print-preview">
          <div className="delivery-print-actions">
            <button className="secondary-button" type="button" onClick={() => setQuotationOpen(false)}>{text("close")}</button>
            <button className="primary-button" type="button" disabled={!quotationQuery.data?.data} onClick={() => window.print()}>
              <Printer size={15} /> {text("printOrSavePdf")}
            </button>
          </div>
          {quotationQuery.isPending ? (
            <p className="state-message">{text("loading")}</p>
          ) : quotationQuery.error || !quotationQuery.data?.data ? (
            <p className="inline-error" role="alert">
              {quotationQuery.error instanceof ApiError ? quotationQuery.error.message : text("loadFailed")}
            </p>
          ) : (
            <article className="quotation-print-paper">
              <header>
                <img src="/taza-mark.png" alt="Taza" />
                <div>
                  <h2>TAZA PRINTING &amp; ADVERTISING · ታዛ የህትመት ሥራዎች</h2>
                  <h3>{text("quotationTitle")} / {text("quotationTitleAm")}</h3>
                </div>
              </header>
              <dl>
                <div><dt>{text("orderNumber")} / የትዕዛዝ ቁጥር</dt><dd>{quotationQuery.data.data.orderNumber}</dd></div>
                <div><dt>{text("client")} / ደንበኛ</dt><dd>{quotationQuery.data.data.client.name}</dd></div>
                <div><dt>{text("phone")} / ስልክ</dt><dd>{quotationQuery.data.data.client.phone ?? "—"}</dd></div>
                <div><dt>{text("tin")} / የግብር መለያ</dt><dd>{quotationQuery.data.data.client.tin ?? "—"}</dd></div>
                <div><dt>{text("paymentTerms")} / የክፍያ ሁኔታ</dt><dd>{quotationQuery.data.data.paymentTerms.replace(/_/g, " ")}</dd></div>
                <div><dt>{text("issuedAt")} / ቀን</dt><dd>{formatDateForUser(quotationQuery.data.data.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN")}</dd></div>
              </dl>
              <table>
                <thead>
                  <tr>
                    <th>{text("description")} / መግለጫ</th>
                    <th>{text("quantity")} / ብዛት</th>
                    <th>{text("unitPrice")} / የአንዱ ዋጋ</th>
                    <th>{text("subtotal")} / ንዑስ ድምር</th>
                    <th>{text("vatAmount")} / ተ.እ.ታ</th>
                    <th>{text("withholdingAmount")} / ቅድመ ግብር</th>
                  </tr>
                </thead>
                <tbody>
                  {quotationQuery.data.data.lines.map((line) => (
                    <tr key={line.id}>
                      <td>
                        <strong>{line.description}</strong>
                        {line.specification?.type === "PRINT" && (
                          <div><small>{line.specification.width} × {line.specification.height} {line.specification.dimensionUnit} · {line.specification.substrate}</small></div>
                        )}
                        {line.specification?.type === "GARMENT" && (
                          <div><small>{garmentSizesSummary(line.specification.sizeQuantities, text)}</small></div>
                        )}
                      </td>
                      <td>{line.quantity} {line.unit}</td>
                      <td>{line.unitPrice} ETB</td>
                      <td>{line.subtotalAmount} ETB</td>
                      <td>{line.vatAmount} ETB</td>
                      <td>{line.withholdingTaxAmount} ETB</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="quotation-totals">
                <span>{text("subtotal")}: {quotationQuery.data.data.subtotalSum} ETB</span>
                <span>{text("vatAmount")}: {quotationQuery.data.data.vatSum} ETB</span>
                <span>{text("withholdingAmount")}: {quotationQuery.data.data.withholdingSum} ETB</span>
                <strong>{text("total")} / ጠቅላላ: {quotationQuery.data.data.totalAmount} ETB</strong>
              </div>
              <p><small>{text("quotationNotes")}</small></p>
            </article>
          )}
        </section>
      )}
    </div>
  );
}
