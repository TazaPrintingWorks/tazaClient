import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Copy,
  Link2,
  Pencil,
  Printer,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { BlockerNotice } from "../../components/ui/BlockerNotice";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { IncompleteActionDialog } from "../../components/ui/IncompleteActionDialog";
import { NextActionCard } from "../../components/ui/NextActionCard";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { loadActionDraft, removeActionDraft, saveActionDraft } from "../../lib/actionDraftStore";
import { speakActionAlert } from "../../lib/alertAudio";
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
  paymentHold?: boolean;
  paymentHoldReason?: string | null;
  financeReceivedAt?: string | null;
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
  "DESIGN_SUBMITTED",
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
  DESIGN_SUBMITTED: "statusDesignSubmitted",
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
  if (status === "DESIGN_SUBMITTED" || status === "AWAITING_DESIGN_APPROVAL" || status === "AWAITING_SAMPLE_APPROVAL" || status === "DESIGN_APPROVED" || status === "ON_HOLD") {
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
  const [printingMaterialReceipt, setPrintingMaterialReceipt] = useState<ClientMaterialReceiptItem | null>(null);
  const [actionNotes, setActionNotes] = useState("");
  const [selectedDesignerId, setSelectedDesignerId] = useState("");
  const [selectedLinkedOrderId, setSelectedLinkedOrderId] = useState("");
  const [approvalChannel, setApprovalChannel] = useState("");
  const [approvalClientContact, setApprovalClientContact] = useState("");
  const [approvalDecision, setApprovalDecision] = useState("");
  const [reopenDesign, setReopenDesign] = useState(false);
  const [returnToDesignQueue, setReturnToDesignQueue] = useState(true);
  const [massQty, setMassQty] = useState("");
  const [massDueDateTime, setMassDueDateTime] = useState("");
  const [massUrgency, setMassUrgency] = useState<"LOW" | "MEDIUM" | "HIGH" | "EMERGENCY">("MEDIUM");
  const [massMaterialSource, setMassMaterialSource] = useState<"COMPANY_STOCK" | "CUSTOMER_SUPPLIED">("COMPANY_STOCK");
  const [activeOrderTab, setActiveOrderTab] = useState<OrderDetailTab>("overview");
  const [actionDraftRestored, setActionDraftRestored] = useState(false);
  const [actionLeaveConfirmOpen, setActionLeaveConfirmOpen] = useState(false);
  const orderTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const text = (key: TranslationKey) => translate(language, key);

  useEffect(() => {
    setSelectedAction(null);
    setConfirmOpen(false);
    setQuotationOpen(false);
    setDraftMessage("");
    setActiveOrderTab("overview");
  }, [id]);

  const orderQuery = useQuery({
    queryKey: ["order", id],
    queryFn: () => apiClient.request<OrderDetailResponse>(`/orders/${encodeURIComponent(id)}`),
    enabled: Boolean(id),
  });

  const order = orderQuery.data?.data;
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
  const canReadQuotation = order?.totalAmount !== undefined &&
    (user?.permissions.includes("orders:read") ?? false) &&
    (user?.permissions.includes("orders:read:financial") ?? false);
  const quotationQuery = useQuery({
    queryKey: ["order-quotation", id],
    queryFn: () => apiClient.request<{ data: QuotationDetails }>(
      `/orders/${encodeURIComponent(id)}/quotation`,
    ),
    enabled: Boolean(id) && quotationOpen && canReadQuotation,
  });
  const canReadProduction = user?.permissions.includes("production:read") ?? false;
  const canAccessBilling = (user?.permissions.includes("billing:read") ?? false) && canReadQuotation;
  const orderBillingQuery = useQuery({
    queryKey: ["billing", "overview", "order", id],
    queryFn: () => apiClient.request<{ data: OrderBillingSummary }>("/billing/overview"),
    enabled: Boolean(id) && canAccessBilling && activeOrderTab === "billing",
  });
  const historyPagination = usePagination(orderQuery.data?.timeline ?? [], 10, `${id}-${activeOrderTab}`);


  const duplicateMutation = useMutation({
    mutationFn: () => apiClient.request<{ data: { id: string } }>(`/orders/${encodeURIComponent(id)}/duplicate`, {
      method: "POST",
    }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["orders"] });
      navigate(`/orders/${encodeURIComponent(result.data.id)}`);
    },
  });
  const isRestrictedOperatorOrDesigner = ["PRINT_OPERATOR", "GARMENT_OPERATOR", "DESIGNER"].includes(user?.role ?? "");
  const canReadClientMaterials =
    !isRestrictedOperatorOrDesigner &&
    ((user?.permissions.includes("orders:read") ?? false) ||
      (user?.permissions.includes("production:read") ?? false));
  const canRecordClientMaterials =
    (user?.permissions.includes("orders:workflow:manage") ?? false) ||
    (user?.role === "ACCOUNTANT" && (user?.permissions.includes("billing:manage") ?? false)) ||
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
      setEditDraftOpen(false);
      setDraftMessage(text("draftUpdated"));
      showSuccessToast(text("draftUpdated"));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", id] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
        queryClient.invalidateQueries({ queryKey: ["order-quotation", id] }),
      ]);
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
    onSuccess: async (_data, completedAction) => {
      removeActionDraft(user?.id, `order-action:${id}:${completedAction}`);
      setActionDraftRestored(false);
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
        ...(action === "record_design_decision" && approvalDecision === "REJECTED"
          ? { returnToDesignQueue }
          : {}),
        ...(action === "prepare_mass_tickets"
          ? {
              ...(massQty.trim() && order?.lines.length === 1 ? { massProductionQuantity: massQty.trim() } : {}),
              ...(massDueDateTime ? { dueDateTime: new Date(massDueDateTime).toISOString() } : {}),
              urgencyLevel: massUrgency,
              materialSource: massMaterialSource,
            }
          : {}),
      };
      return apiClient.request<WorkflowActionResponse>(
        `/orders/${encodeURIComponent(id)}/actions/${action}`,
        { method: "POST", body: JSON.stringify(body) },
      );
    },
    onSuccess: async (_data, completedAction) => {
      removeActionDraft(user?.id, `order-action:${id}:${completedAction}`);
      setActionDraftRestored(false);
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
      setReturnToDesignQueue(true);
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

  interface WorkflowDraftData {
    actionNotes: string;
    selectedDesignerId: string;
    approvalChannel: string;
    approvalClientContact: string;
    approvalDecision: string;
    reopenDesign: boolean;
  }

  function openAction(action: OrderWorkflowAction) {
    const saved = loadActionDraft<WorkflowDraftData>(user?.id, `order-action:${id}:${action}`);
    setSelectedAction(action);
    setConfirmOpen(false);
    setActionLeaveConfirmOpen(false);
    if (saved) {
      setActionNotes(saved.data.actionNotes ?? "");
      setSelectedDesignerId(saved.data.selectedDesignerId ?? "");
      setApprovalChannel(saved.data.approvalChannel ?? "");
      setApprovalClientContact(saved.data.approvalClientContact ?? "");
      setApprovalDecision(saved.data.approvalDecision ?? "");
      setReopenDesign(Boolean(saved.data.reopenDesign));
      setActionDraftRestored(true);
      speakActionAlert(text("incompleteActionRestored"), language);
    } else {
      setActionNotes("");
      setSelectedDesignerId("");
      setApprovalChannel("");
      setApprovalClientContact("");
      setApprovalDecision("");
      setReopenDesign(false);
      setActionDraftRestored(false);
    }
    setReturnToDesignQueue(true);
    setMassQty(order?.lines[0]?.quantity ?? "");
    setMassDueDateTime(
      order?.deliveryDeadline
        ? new Date(order.deliveryDeadline).toISOString().slice(0, 16)
        : "",
    );
    setMassUrgency("MEDIUM");
    setMassMaterialSource("COMPANY_STOCK");
    actionMutation.reset();
  }

  function updateDraftLine(index: number, patch: Partial<DraftLineEdit>) {
    setDraftLines((current) => current.map((line, lineIndex) => {
      if (lineIndex !== index) return line;
      const next = { ...line, ...patch };
      if (patch.quantity !== undefined || patch.unitPrice !== undefined) {
        const subtotal = Math.max(0, Number(next.quantity || 0)) * Math.max(0, Number(next.unitPrice || 0));
        next.subtotalAmount = subtotal.toFixed(2);
        const oldSubtotal = Math.max(0, Number(line.subtotalAmount || 0));
        if (oldSubtotal > 0 && Number(line.vatAmount) > 0) {
          next.vatAmount = (subtotal * (Number(line.vatAmount) / oldSubtotal)).toFixed(2);
        }
        if (oldSubtotal > 0 && Number(line.withholdingTaxAmount) > 0) {
          next.withholdingTaxAmount = (subtotal * (Number(line.withholdingTaxAmount) / oldSubtotal)).toFixed(2);
        }
      }
      return next;
    }));
  }

  const isActionDrawerDirty = Boolean(
    actionNotes.trim() ||
    selectedDesignerId ||
    approvalChannel ||
    approvalClientContact.trim() ||
    approvalDecision,
  );

  function requestCloseActionDrawer() {
    if (selectedAction && isActionDrawerDirty) {
      setActionLeaveConfirmOpen(true);
      return;
    }
    setSelectedAction(null);
    setActionDraftRestored(false);
  }

  function saveWorkflowActionDraftAndClose() {
    if (!selectedAction || !order) return;
    const label = text(actionTranslationKeys[selectedAction]);
    saveActionDraft<WorkflowDraftData>(user?.id, {
      id: `order-action:${id}:${selectedAction}`,
      kind: "ORDER_WORKFLOW",
      title: `${order.orderNumber} · ${label}`,
      route: `/orders/${id}`,
      suggestionEn: `Reopen "${label}" on ${order.orderNumber} to finish and submit your saved inputs.`,
      suggestionAm: `በ${order.orderNumber} ላይ የተቀመጠውን "${label}" እርምጃ ለማጠናቀቅ እንደገና ይክፈቱ።`,
      data: {
        actionNotes,
        selectedDesignerId,
        approvalChannel,
        approvalClientContact,
        approvalDecision,
        reopenDesign,
      },
    });
    setActionLeaveConfirmOpen(false);
    setSelectedAction(null);
    setActionDraftRestored(false);
    showSuccessToast(text("incompleteActionSavedToast"));
    speakActionAlert(text("incompleteActionSavedToast"), language);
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
                        <button
                          type="button"
                          className="secondary-button compact-btn"
                          onClick={() => setPrintingMaterialReceipt(entry)}
                        >
                          <Printer size={13} /> {text("printReceiptVoucherBtn")}
                        </button>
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
              <div className="card-heading"><div><h3>{text("designHandoffTitle")}</h3><p>{text("designHandoffHelper")}</p></div></div>
              {order.status === "DESIGN_IN_PROGRESS" && user?.role === "DESIGNER" && (
                <Link className="primary-button" to="/design-queue">{text("openDesignQueue")}</Link>
              )}
              {order.status === "DESIGN_SUBMITTED" && (user?.role === "FIRST_MANAGER" || user?.role === "SECOND_MANAGER") && (
                <p className="approval-warning">{text("designSubmittedManagerReview")}</p>
              )}
              <div className="design-handoff-facts">
                <span>{text("status")}: <strong>{text(statusTranslationKeys[order.status] ?? "status")}</strong></span>
                <span>{text("designRevisions")}: <strong>{order.designRevisions}</strong></span>
                <span>{text("sampleRevisions")}: <strong>{order.sampleRevisions}</strong></span>
              </div>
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
                          <small>{text(approvalChannelTranslationKeys[approval.channel])} · {text("approvalRevision")} {approval.revision} · {approval.loggedBy}{approval.clientContact ? ` · ${approval.clientContact}` : ""}</small>
                        </div>
                        <StatusBadge label={approval.decision ? text(approvalDecisionTranslationKeys[approval.decision]) : text("pendingApproval")} tone={approval.decision === "APPROVED" ? "emerald" : approval.decision === "REJECTED" ? "crimson" : "amber"} />
                      </div>
                      {approval.isStalled && <p className="approval-warning">{text("approvalStalled")}</p>}
                      {approval.dispatchNotes && <p>{text("approvalDispatchNotes")}: {approval.dispatchNotes}</p>}
                      {approval.decisionNotes && <p>{text("approvalNotes")}: {approval.decisionNotes}</p>}
                      <small className="approval-history-date">{formatDateForUser(approval.dispatchedAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}{approval.decidedBy ? ` · ${approval.decidedBy}` : ""}</small>
                    </article>
                  ))}
                </div>
              ) : <p className="state-message">{text("noApprovalHistory")}</p>}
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
                      <Link className="secondary-button" to={`/floor-tickets?ticketId=${encodeURIComponent(ticket.id)}`}>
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
            {order.paymentHold && (
              <div className="payment-hold-banner" role="alert">
                <ShieldAlert size={18} aria-hidden="true" />
                <div>
                  <strong>{text("paymentHoldBannerTitle")}</strong>
                  {order.paymentHoldReason && <p style={{ margin: "2px 0 0", fontSize: "0.82rem" }}>{order.paymentHoldReason}</p>}
                </div>
              </div>
            )}
            <section className="content-card">
              <div className="card-heading">
                <h3>{text("financialSummary")}</h3>
                <div className="inventory-row-actions">
                  {order.financeReceivedAt && (
                    <StatusBadge label={text("financeReceiptConfirmedBadge")} tone="emerald" icon="done" />
                  )}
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
              <>
                <ol className="timeline">
                  {historyPagination.pagedItems.map((entry) => (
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
                <PaginationBar
                  language={language}
                  page={historyPagination.page}
                  totalPages={historyPagination.totalPages}
                  onPageChange={historyPagination.setPage}
                />
              </>
            ) : <p className="state-message">{text("noHistory")}</p>}
          </section>
        )}
      </div>

      <ActionDrawer
        open={editDraftOpen}
        title={text("editDraft")}
        subtitle={order.orderNumber}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setEditDraftOpen(false)}
      >
        <form className="page-stack" onSubmit={(event) => { event.preventDefault(); updateDraftMutation.mutate(); }}>
          <div className="form-grid">
            <label className="workflow-field">
              <span>{text("paymentTerms")}</span>
              <select value={draftPaymentTerms} onChange={(event) => setDraftPaymentTerms(event.target.value as typeof draftPaymentTerms)}>
                <option value="FULL_UPFRONT">Full upfront</option>
                <option value="DEPOSIT">Deposit</option>
                <option value="ON_DELIVERY">On delivery</option>
                <option value="CREDIT">Credit</option>
              </select>
            </label>
            <label className="workflow-field">
              <span>{text("depositGate")}</span>
              <select value={draftDepositGate} onChange={(event) => setDraftDepositGate(event.target.value as typeof draftDepositGate)}>
                <option value="BEFORE_DESIGN">Before design</option>
                <option value="BEFORE_PRODUCTION">Before production</option>
              </select>
            </label>
            <label className="workflow-field">
              <span>{text("deadline")}</span>
              <input type="date" value={draftDeadline} onChange={(event) => setDraftDeadline(event.target.value)} />
            </label>
          </div>
          {draftLines.map((line, index) => (
            <section className="content-card" key={`${line.itemType}-${index}`}>
              <div className="card-heading"><h3>{text("workDescription")} {index + 1}</h3></div>
              <label className="workflow-field">
                <span>{text("workDescription")}</span>
                <input required maxLength={500} value={line.description} onChange={(event) => updateDraftLine(index, { description: event.target.value })} />
              </label>
              <div className="form-grid">
                <label className="workflow-field">
                  <span>{text("quantity")}</span>
                  <input required type="number" min="0.001" step="0.001" value={line.quantity} onChange={(event) => updateDraftLine(index, { quantity: event.target.value })} />
                </label>
                <label className="workflow-field">
                  <span>{text("unit")}</span>
                  <input required maxLength={24} value={line.unit} onChange={(event) => updateDraftLine(index, { unit: event.target.value })} />
                </label>
                <label className="workflow-field">
                  <span>{text("unitPrice")}</span>
                  <input required type="number" min="0" step="0.01" value={line.unitPrice} onChange={(event) => updateDraftLine(index, { unitPrice: event.target.value })} />
                </label>
              </div>
              {line.itemType === "PRINT" && line.specification.type === "PRINT" && (
                <div className="form-grid">
                  <label className="workflow-field">
                    <span>{text("width")}</span>
                    <input required type="number" min="0.01" step="0.01" value={line.specification.width} onChange={(event) => updateDraftLine(index, { specification: { ...line.specification as PrintSpecification, width: event.target.value } })} />
                  </label>
                  <label className="workflow-field">
                    <span>{text("height")}</span>
                    <input required type="number" min="0.01" step="0.01" value={line.specification.height} onChange={(event) => updateDraftLine(index, { specification: { ...line.specification as PrintSpecification, height: event.target.value } })} />
                  </label>
                  <label className="workflow-field">
                    <span>{text("dimensionUnit")}</span>
                    <select value={line.specification.dimensionUnit} onChange={(event) => updateDraftLine(index, { specification: { ...line.specification as PrintSpecification, dimensionUnit: event.target.value as PrintSpecification["dimensionUnit"] } })}>
                      <option value="MM">MM</option><option value="CM">CM</option><option value="M">M</option>
                    </select>
                  </label>
                  <label className="workflow-field">
                    <span>{text("substrate")}</span>
                    <input required maxLength={120} value={line.specification.substrate} onChange={(event) => updateDraftLine(index, { specification: { ...line.specification as PrintSpecification, substrate: event.target.value } })} />
                  </label>
                </div>
              )}
              {line.itemType === "GARMENT" && line.specification.type === "GARMENT" && (
                <div className="form-grid">
                  {garmentSizes.map((size) => (
                    <label className="workflow-field" key={size}>
                      <span>{text(garmentSizeLabels[size])}</span>
                      <input type="number" min="0" step="1" value={line.specification.type === "GARMENT" ? line.specification.sizeQuantities[size] : "0"} onChange={(event) => {
                        const currentSpec = line.specification;
                        if (currentSpec.type !== "GARMENT") return;
                        const sizeQuantities = { ...currentSpec.sizeQuantities, [size]: event.target.value };
                        const quantity = String(Object.values(sizeQuantities).reduce((total, count) => total + Math.max(0, Number(count || 0)), 0));
                        updateDraftLine(index, { quantity, specification: { type: "GARMENT", sizeQuantities } });
                      }} />
                    </label>
                  ))}
                </div>
              )}
              <p className="muted-text">{text("subtotal")}: {line.subtotalAmount} ETB · {text("vatAmount")}: {line.vatAmount} ETB · {text("withholdingAmount")}: {line.withholdingTaxAmount} ETB</p>
            </section>
          ))}
          {updateDraftMutation.error && <p className="inline-error" role="alert">{updateDraftMutation.error instanceof ApiError ? updateDraftMutation.error.message : text("saveFailed")}</p>}
          <div className="form-actions">
            <button type="button" className="secondary-button" onClick={() => setEditDraftOpen(false)} disabled={updateDraftMutation.isPending}>{text("cancel")}</button>
            <button type="submit" className="primary-button" disabled={updateDraftMutation.isPending}>{updateDraftMutation.isPending ? text("saving") : text("saveChanges")}</button>
          </div>
        </form>
      </ActionDrawer>

      <ActionDrawer
        open={quotationOpen}
        title={text("printQuotation")}
        subtitle={order.orderNumber}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setQuotationOpen(false)}
      >
        {quotationQuery.isPending ? <p className="state-message">{text("loading")}</p> : quotationQuery.error ? (
          <p className="inline-error" role="alert">{quotationQuery.error instanceof ApiError ? quotationQuery.error.message : text("loadFailed")}</p>
        ) : quotationQuery.data?.data ? (
          <div className="page-stack quotation-print-area">
            <div className="card-heading"><div><h3>{quotationQuery.data.data.orderNumber}</h3><p>{quotationQuery.data.data.client.name}</p></div><StatusBadge label={text(statusTranslationKeys[quotationQuery.data.data.status] ?? "status")} /></div>
            <div className="table-scroll"><table className="data-table"><thead><tr><th>{text("workDescription")}</th><th>{text("quantity")}</th><th>{text("unitPrice")}</th><th>{text("subtotal")}</th></tr></thead><tbody>
              {quotationQuery.data.data.lines.map((line) => <tr key={line.id}><td>{line.description}</td><td>{line.quantity} {line.unit}</td><td>{line.unitPrice}</td><td>{line.subtotalAmount}</td></tr>)}
            </tbody></table></div>
            <dl className="summary-list"><div><dt>{text("subtotal")}</dt><dd>{quotationQuery.data.data.subtotalSum} ETB</dd></div><div><dt>{text("vatAmount")}</dt><dd>{quotationQuery.data.data.vatSum} ETB</dd></div><div><dt>{text("withholdingAmount")}</dt><dd>{quotationQuery.data.data.withholdingSum} ETB</dd></div><div><dt>{text("total")}</dt><dd>{quotationQuery.data.data.totalAmount} ETB</dd></div></dl>
            <div className="form-actions"><button type="button" className="primary-button" onClick={() => window.print()}><Printer size={15} /> {text("printQuotation")}</button></div>
          </div>
        ) : null}
      </ActionDrawer>

      <ActionDrawer
        open={Boolean(selectedAction && selectedActionOption)}
        title={selectedAction ? text(actionTranslationKeys[selectedAction]) : ""}
        subtitle={order.orderNumber}
        closeLabel={text("closeDialogLabel")}
        onClose={requestCloseActionDrawer}
      >
        {selectedAction && selectedActionOption && (
          <form className="page-stack" onSubmit={submitAction}>
            {actionDraftRestored && (
              <div className="pending-draft-bar" role="status">
                <span>{text("incompleteActionRestored")}</span>
                <button
                  type="button"
                  className="secondary-button compact-btn"
                  onClick={() => {
                    removeActionDraft(user?.id, `order-action:${id}:${selectedAction}`);
                    setActionDraftRestored(false);
                    setActionNotes("");
                    setSelectedDesignerId("");
                    setApprovalChannel("");
                    setApprovalClientContact("");
                    setApprovalDecision("");
                    setReopenDesign(false);
                  }}
                >
                  {text("incompleteActionDiscardDraft")}
                </button>
              </div>
            )}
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
            {selectedAction === "record_design_decision" && approvalDecision === "REJECTED" && (
              <label className="checkbox-field">
                <input type="checkbox" checked={returnToDesignQueue} onChange={(event) => setReturnToDesignQueue(event.target.checked)} />
                <span>{text("returnToDesignQueueLabel")}</span>
              </label>
            )}
            {selectedAction === "prepare_mass_tickets" && (
              <>
                {order.lines.length === 1 && (
                  <label className="workflow-field">
                    <span>{text("massDispatchQtyLabel")}</span>
                    <input
                      type="number"
                      min="0.001"
                      step="any"
                      value={massQty}
                      onChange={(event) => setMassQty(event.target.value)}
                    />
                  </label>
                )}
                <label className="workflow-field">
                  <span>{text("massDispatchDueLabel")}</span>
                  <input
                    type="datetime-local"
                    value={massDueDateTime}
                    onChange={(event) => setMassDueDateTime(event.target.value)}
                  />
                </label>
                <label className="workflow-field">
                  <span>{text("urgencyLevelLabel")}</span>
                  <select
                    value={massUrgency}
                    onChange={(event) => setMassUrgency(event.target.value as typeof massUrgency)}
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
                    onChange={(event) => setMassMaterialSource(event.target.value as typeof massMaterialSource)}
                  >
                    <option value="COMPANY_STOCK">{text("materialSourceCompanyStock")}</option>
                    <option value="CUSTOMER_SUPPLIED">{text("materialSourceCustomerSupplied")}</option>
                  </select>
                </label>
              </>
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
              <button className="secondary-button" type="button" onClick={requestCloseActionDrawer} disabled={actionMutation.isPending}>{text("cancel")}</button>
              <button className={selectedAction === "cancel" ? "secondary-button workflow-danger-button" : "primary-button"} type="submit" disabled={actionMutation.isPending || !isNotesValid || !isDesignerActionValid || !isChannelValid || !isDecisionValid || (selectedAction === "assign_designer" && designersQuery.isPending)}>
                {actionMutation.isPending ? text("saving") : text("confirmAction")}
              </button>
            </div>
          </form>
        )}
      </ActionDrawer>

      <IncompleteActionDialog
        open={actionLeaveConfirmOpen}
        language={language}
        actionTitle={selectedAction ? text(actionTranslationKeys[selectedAction]) : text("orders")}
        suggestion={
          language === "am"
            ? "አስፈላጊውን ማስታወሻ ወይም ምርጫ ያስገቡ ወይም በኋላ ከቀድሞው ወረፋዎ ለመቀጠል ያስቀምጡ።"
            : "Complete the required selection/note or save your progress to continue from your queue later."
        }
        onContinue={() => setActionLeaveConfirmOpen(false)}
        onSaveAndLeave={saveWorkflowActionDraftAndClose}
      />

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
        open={Boolean(printingMaterialReceipt)}
        title={text("customerMaterialVoucherTitle")}
        subtitle={order.orderNumber}
        closeLabel={text("closeDialogLabel")}
        onClose={() => setPrintingMaterialReceipt(null)}
      >
        {printingMaterialReceipt && (
          <div className="page-stack">
            <div className="quotation-print-area">
              <div className="card-heading">
                <div>
                  <h3>Taza Printing &amp; Advertising</h3>
                  <p>{text("customerMaterialVoucherTitle")} · {order.orderNumber}</p>
                </div>
              </div>
              <dl className="financial-list">
                <div><dt>{text("orderNumber")}</dt><dd>{order.orderNumber}</dd></div>
                <div><dt>{text("client")}</dt><dd>{order.client.name}</dd></div>
                <div><dt>{text("materialItemName")}</dt><dd>{printingMaterialReceipt.itemName}</dd></div>
                <div><dt>{text("quantity")}</dt><dd>{printingMaterialReceipt.quantity} {printingMaterialReceipt.unit}</dd></div>
                <div><dt>{text("conditionNotes")}</dt><dd>{printingMaterialReceipt.conditionNotes ?? "—"}</dd></div>
                <div><dt>{text("receivedByStaffLabel")}</dt><dd>{printingMaterialReceipt.receivedBy.fullName}</dd></div>
                <div>
                  <dt>{text("date")}</dt>
                  <dd>{formatDateForUser(printingMaterialReceipt.receivedAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</dd>
                </div>
              </dl>
            </div>
            <div className="form-actions">
              <button type="button" className="secondary-button" onClick={() => setPrintingMaterialReceipt(null)}>
                {text("closeDialogLabel")}
              </button>
              <button type="button" className="primary-button" onClick={() => window.print()}>
                <Printer size={15} /> {text("printReceiptVoucherBtn")}
              </button>
            </div>
          </div>
        )}
      </ActionDrawer>

    </div>
  );
}
