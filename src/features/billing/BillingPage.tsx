import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCircle2, FilePlus2, Landmark, Lock, LockOpen, Printer, RotateCcw, Send, ShieldCheck } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { ApiError, apiClient, openProtectedFile, uploadBinaryFile } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";

type ChequeEvent = {
  id: string;
  type: "RECEIVED" | "DEPOSITED" | "CLEARED" | "BOUNCED";
  notes: string | null;
  createdAt: string;
};

type InvoicePayment = {
  id: string;
  amount: string;
  method: "CASH" | "BANK_TRANSFER" | "CHEQUE";
  reference: string | null;
  fiscalReceiptNumber?: string | null;
  vatAmount?: string | null;
  withholdingAmount?: string | null;
  receiptUrl?: string | null;
  receiptOriginalName?: string | null;
  receivedByName?: string | null;
  receivedAt: string;
  cheque: null | {
    id: string;
    chequeNumber: string;
    bankName: string;
    drawerName: string | null;
    events: ChequeEvent[];
  };
};

type Invoice = {
  id: string;
  invoiceNumber: string;
  orderId: string;
  orderNumber: string;
  clientName: string;
  kind: "DEPOSIT" | "FINAL";
  amount: string;
  dueAt: string | null;
  createdAt: string;
  balanceDue: string;
  availableToCollect: string;
  agingDays: number;
  payments: InvoicePayment[];
};

type Delivery = {
  id: string;
  status: "DRAFT" | "DELIVERED" | "CANCELLED";
  recipientName: string;
  recipientPhone?: string | null;
  signedNoteUrl?: string | null;
  signedNoteOriginalName?: string | null;
  createdAt: string;
  deliveredAt: string | null;
  lines: Array<{ orderLineId: string; quantity: string }>;
};

type BillingLine = {
  id: string;
  description: string;
  quantity: string;
  unit: string;
  producedGoodQuantity: string;
};

type BillingOrder = {
  id: string;
  orderNumber: string;
  client: { id: string; name: string; creditLimit: string };
  status: string;
  paymentTerms: "FULL_UPFRONT" | "DEPOSIT" | "ON_DELIVERY" | "CREDIT";
  depositGate: string;
  paymentStatus: string;
  totalAmount: string;
  financeReceivedAt?: string | null;
  financeReceivedByName?: string | null;
  paymentHold?: boolean;
  paymentHoldReason?: string | null;
  paymentHoldAt?: string | null;
  lines: BillingLine[];
  creditAuthorizations: Array<{
    id: string;
    amount: string;
    expiresAt: string | null;
    reason: string;
    createdAt: string;
    authorizedBy: string;
  }>;
  deliveries: Delivery[];
};

type BankAccountItem = {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  isActive: boolean;
};

type StaffMemberItem = {
  id: string;
  fullName: string;
  role: string;
};

type BillingOverview = {
  orders: BillingOrder[];
  invoices: Invoice[];
  bankAccounts?: BankAccountItem[];
  staffMembers?: StaffMemberItem[];
  recentDeliveries: Array<{
    id: string;
    orderNumber: string;
    clientName: string;
    recipientName: string;
    deliveredAt: string | null;
  }>;
  aging: {
    current: string;
    days31To60: string;
    days61To90: string;
    over90: string;
  };
  cancelledOrders?: Array<{
    id: string;
    orderNumber: string;
    clientName: string;
    totalAmount: string;
    settledAmount: string;
    settlement: null | {
      id: string;
      decision: "REFUND" | "RETAINED";
      amount: string;
      reference: string | null;
      reason: string;
      decidedAt: string;
      decidedBy: string;
    };
  }>;
};

type DeliveryDetails = {
  id: string;
  orderNumber: string;
  clientName: string;
  recipientName: string;
  recipientPhone?: string | null;
  notes: string | null;
  status: Delivery["status"];
  deliveredAt: string | null;
  signedAt: string | null;
  signatureDataUrl: string | null;
  signedNoteUrl?: string | null;
  signedNoteOriginalName?: string | null;
  lines: Array<{ description: string; unit: string; quantity: string }>;
};

const money = (value: string) =>
  new Intl.NumberFormat("en-ET", { style: "currency", currency: "ETB" }).format(Number(value));

function useBillingText(language: Language) {
  return (english: string, amharic: string) => language === "am" ? amharic : english;
}

function errorText(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export function BillingPage({ language }: { language: Language }) {
  const text = useBillingText(language);
  const { user } = useSession();
  const queryClient = useQueryClient();
  const canManage = user?.permissions.includes("billing:manage") ?? false;
  const isManager = user?.role === "FIRST_MANAGER" || user?.role === "SECOND_MANAGER";
  const canAuthorizeCredit = user?.permissions.includes("billing:credit:approve") ?? false;
  const [activeTab, setActiveTab] = useState<"awaiting" | "invoices" | "payments" | "cheques" | "deliveries" | "credit" | "banks" | "cancelled">("invoices");
  const [holdTarget, setHoldTarget] = useState<BillingOrder | null>(null);
  const [holdReason, setHoldReason] = useState("");
  const [bankNameInput, setBankNameInput] = useState("");
  const [bankAccountNameInput, setBankAccountNameInput] = useState("");
  const [bankAccountNumberInput, setBankAccountNumberInput] = useState("");
  const [bankError, setBankError] = useState("");
  const [printDeliveryId, setPrintDeliveryId] = useState<string | null>(null);
  const [printPayment, setPrintPayment] = useState<(InvoicePayment & {
    invoiceNumber: string;
    orderNumber: string;
    clientName: string;
    chequeStatus: string;
  }) | null>(null);
  const [issueTarget, setIssueTarget] = useState<{ order: BillingOrder; kind: "DEPOSIT" | "FINAL" } | null>(null);
  const [paymentTarget, setPaymentTarget] = useState<Invoice | null>(null);
  const [creditTarget, setCreditTarget] = useState<BillingOrder | null>(null);
  const [deliveryTarget, setDeliveryTarget] = useState<BillingOrder | null>(null);
  const [settlementTarget, setSettlementTarget] = useState<NonNullable<BillingOverview["cancelledOrders"]>[number] | null>(null);

  const overviewQuery = useQuery({
    queryKey: ["billing", "overview"],
    queryFn: () => apiClient.request<{ data: BillingOverview }>("/billing/overview"),
    refetchInterval: 60_000,
  });
  const overview = overviewQuery.data?.data;
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["billing"] }),
      queryClient.invalidateQueries({ queryKey: ["orders"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  };
  const invalidateWithToast = async () => {
    showSuccessToast(translate(language, "toastBillingSaved"));
    await invalidate();
  };

  const openInvoices = overview?.invoices.filter((invoice) => Number(invoice.balanceDue) > 0) ?? [];
  const paymentHistory = (overview?.invoices ?? [])
    .flatMap((invoice) => invoice.payments.map((payment) => ({
      ...payment,
      invoiceNumber: invoice.invoiceNumber,
      orderNumber: invoice.orderNumber,
      clientName: invoice.clientName,
      chequeStatus: payment.cheque?.events[payment.cheque.events.length - 1]?.type ?? "RECORDED",
    })))
    .sort((left, right) => right.receivedAt.localeCompare(left.receivedAt));
  const chequePayments = paymentHistory.filter((payment) => payment.cheque !== null);
  const creditQueue = (overview?.orders ?? []).filter(
    (order) => order.status !== "CANCELLED" && order.status !== "DELIVERED_AND_CLOSED",
  );
  const deliveryQueue = (overview?.orders ?? []).filter(
    (order) => order.status === "PRODUCTION_COMPLETED" || order.status === "READY_FOR_DELIVERY",
  );
  const awaitingReceiptQueue = (overview?.orders ?? []).filter(
    (order) => order.status === "PRODUCTION_COMPLETED",
  );
  const bankAccounts = overview?.bankAccounts ?? [];
  const staffMembers = overview?.staffMembers ?? [];

  const confirmReceiptMutation = useMutation({
    mutationFn: (orderId: string) =>
      apiClient.request(`/billing/orders/${encodeURIComponent(orderId)}/confirm-receipt`, { method: "POST" }),
    onSuccess: invalidateWithToast,
  });

  const holdMutation = useMutation({
    mutationFn: ({ orderId, hold, reason }: { orderId: string; hold: boolean; reason?: string }) =>
      apiClient.request(`/billing/orders/${encodeURIComponent(orderId)}/payment-hold`, {
        method: "POST",
        body: JSON.stringify({ hold, ...(reason ? { reason } : {}) }),
      }),
    onSuccess: async () => {
      setHoldTarget(null);
      setHoldReason("");
      await invalidateWithToast();
    },
  });

  const addBankMutation = useMutation({
    mutationFn: () =>
      apiClient.request("/billing/bank-accounts", {
        method: "POST",
        body: JSON.stringify({
          bankName: bankNameInput.trim(),
          accountName: bankAccountNameInput.trim(),
          accountNumber: bankAccountNumberInput.trim(),
        }),
      }),
    onSuccess: async () => {
      setBankNameInput("");
      setBankAccountNameInput("");
      setBankAccountNumberInput("");
      setBankError("");
      await invalidateWithToast();
    },
    onError: (cause) => setBankError(errorText(cause, text("Could not add bank account.", "የባንክ ሂሳቡን መጨመር አልተቻለም።"))),
  });

  const toggleBankMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiClient.request(`/billing/bank-accounts/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: invalidateWithToast,
  });

  const invoicePagination = usePagination(openInvoices, 10, activeTab);
  const paymentPagination = usePagination(paymentHistory, 10, activeTab);
  const chequePagination = usePagination(chequePayments, 10, activeTab);
  const creditPagination = usePagination(creditQueue, 10, activeTab);
  const deliveryPagination = usePagination(deliveryQueue, 10, activeTab);

  if (overviewQuery.isPending) {
    return <section className="content-card state-message" role="status">{text("Loading billing…", "የክፍያ መረጃ በመጫን ላይ…")}</section>;
  }
  if (overviewQuery.error || !overview) {
    return (
      <section className="content-card state-message state-error" role="alert">
        <p>{errorText(overviewQuery.error, text("Could not load billing data.", "የክፍያ መረጃን መጫን አልተቻለም።"))}</p>
        <button className="secondary-button" type="button" onClick={() => void overviewQuery.refetch()}>
          {translate(language, "retry")}
        </button>
      </section>
    );
  }

  const chequesInTransit = chequePayments.filter(
    (payment) => payment.chequeStatus === "RECEIVED" || payment.chequeStatus === "DEPOSITED",
  );
  const overdueInvoices = openInvoices.filter((invoice) => invoice.agingDays > 30);
  const ordersForDeposit = overview.orders.filter((order) =>
    ["DEPOSIT_PENDING", "DESIGN_QUEUED", "DESIGN_IN_PROGRESS", "AWAITING_DESIGN_APPROVAL",
      "DESIGN_APPROVED", "SAMPLE_PRODUCTION", "AWAITING_SAMPLE_APPROVAL", "SAMPLE_APPROVED",
      "MASS_PRODUCTION", "PRODUCTION_COMPLETED", "READY_FOR_DELIVERY"].includes(order.status) &&
    (order.paymentTerms === "DEPOSIT" || order.paymentTerms === "FULL_UPFRONT") &&
    !overview.invoices.some((invoice) => invoice.orderId === order.id && invoice.kind === "DEPOSIT"),
  );
  const ordersForFinal = overview.orders.filter((order) =>
    ["MASS_PRODUCTION", "PRODUCTION_COMPLETED"].includes(order.status) &&
    !overview.invoices.some((invoice) => invoice.orderId === order.id && invoice.kind === "FINAL"),
  );

  return (
    <div className="page-stack billing-page">
      <PageHeader
        eyebrow={translate(language, "operations")}
        title={text("Billing and delivery", "ክፍያ እና ርክክብ")}
        subtitle={text("Issue invoices, record collections, manage cheque status, and capture signed deliveries.", "ደረሰኞችን ያዘጋጁ፣ ክፍያዎችን ይመዝግቡ፣ ቼኮችን ያስተዳድሩ እና ፊርማ ያለው ርክክብ ይመዝግቡ።")}
        primaryAction={
          canManage && openInvoices[0] ? (
            <button type="button" className="primary-button" onClick={() => setPaymentTarget(openInvoices[0])}>
              {text("Record payment", "ክፍያ መዝግብ")}
            </button>
          ) : undefined
        }
      />

      <section className="billing-aging-grid" aria-label={text("Billing summary", "የክፍያ ማጠቃለያ")}>
        <article className="content-card billing-aging-card">
          <span>{translate(language, "uninvoicedCompletions")}</span>
          <strong>{ordersForFinal.length}</strong>
        </article>
        <article className="content-card billing-aging-card">
          <span>{translate(language, "pendingDepositInvoices")}</span>
          <strong>{ordersForDeposit.length}</strong>
        </article>
        <article className="content-card billing-aging-card">
          <span>{translate(language, "chequesInTransit")}</span>
          <strong>{chequesInTransit.length}</strong>
        </article>
        <article className="content-card billing-aging-card">
          <span>{translate(language, "overdueInvoices")}</span>
          <strong>{overdueInvoices.length}</strong>
        </article>
      </section>

      <div className="order-section-tabs" role="tablist" aria-label={text("Billing sections", "የክፍያ ክፍሎች")}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "awaiting"}
          className={`order-section-tab${activeTab === "awaiting" ? " active" : ""}`}
          onClick={() => setActiveTab("awaiting")}
        >
          {translate(language, "tabAwaitingReceipt")} ({awaitingReceiptQueue.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "invoices"}
          className={`order-section-tab${activeTab === "invoices" ? " active" : ""}`}
          onClick={() => setActiveTab("invoices")}
        >
          {text("Invoices", "ደረሰኞች")} ({openInvoices.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "payments"}
          className={`order-section-tab${activeTab === "payments" ? " active" : ""}`}
          onClick={() => setActiveTab("payments")}
        >
          {text("Payments", "ክፍያዎች")} ({paymentHistory.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "cheques"}
          className={`order-section-tab${activeTab === "cheques" ? " active" : ""}`}
          onClick={() => setActiveTab("cheques")}
        >
          {text("Cheques", "ቼኮች")} ({chequesInTransit.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "deliveries"}
          className={`order-section-tab${activeTab === "deliveries" ? " active" : ""}`}
          onClick={() => setActiveTab("deliveries")}
        >
          {text("Deliveries", "ርክክቦች")} ({deliveryQueue.length})
        </button>
        {canAuthorizeCredit && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "credit"}
            className={`order-section-tab${activeTab === "credit" ? " active" : ""}`}
            onClick={() => setActiveTab("credit")}
          >
            {text("Receivables / Credit", "ብድር እና ቀሪ ሂሳብ")}
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "banks"}
          className={`order-section-tab${activeTab === "banks" ? " active" : ""}`}
          onClick={() => setActiveTab("banks")}
        >
          {translate(language, "tabBankAccounts")} ({bankAccounts.length})
        </button>
        {overview.cancelledOrders && overview.cancelledOrders.length > 0 && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cancelled"}
            className={`order-section-tab${activeTab === "cancelled" ? " active" : ""}`}
            onClick={() => setActiveTab("cancelled")}
          >
            {text("Settlements", "የተሰረዙ ውሳኔ")} ({overview.cancelledOrders.length})
          </button>
        )}
      </div>

      {activeTab === "awaiting" && (
        <section className="content-card billing-section">
          <div className="card-heading">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <CheckCircle2 size={18} />
              <h3>{translate(language, "tabAwaitingReceipt")} ({awaitingReceiptQueue.length})</h3>
            </div>
          </div>
          {awaitingReceiptQueue.length === 0 ? (
            <p className="billing-empty">{text("No completed orders awaiting finance receipt.", "የፋይናንስ ርክክብ የሚጠብቁ የተጠናቀቁ ትዕዛዞች የሉም።")}</p>
          ) : (
            <div className="compact-action-list">
              {awaitingReceiptQueue.map((order) => (
                <div className="billing-draft-row" key={`awaiting-${order.id}`}>
                  <div>
                    <strong>{order.orderNumber} · {order.client.name}</strong>
                    <small className="table-subline">
                      {money(order.totalAmount)} · {order.paymentStatus}
                      {order.financeReceivedAt ? ` · ${translate(language, "financeReceiptConfirmedBadge")} (${order.financeReceivedByName ?? "Finance"})` : ""}
                    </small>
                  </div>
                  <div className="inventory-row-actions">
                    {order.financeReceivedAt ? (
                      <StatusBadge label={translate(language, "financeReceiptConfirmedBadge")} tone="emerald" icon="done" />
                    ) : canManage ? (
                      <button
                        type="button"
                        className="primary-button"
                        disabled={confirmReceiptMutation.isPending}
                        onClick={() => confirmReceiptMutation.mutate(order.id)}
                      >
                        <CheckCircle2 size={15} /> {translate(language, "confirmOrderReceiptBtn")}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "banks" && (
        <section className="content-card billing-section">
          <div className="card-heading">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Landmark size={18} />
              <h3>{translate(language, "tabBankAccounts")}</h3>
            </div>
          </div>
          {canManage && (
            <form
              className="form-grid"
              style={{ marginBottom: "16px" }}
              onSubmit={(e) => {
                e.preventDefault();
                addBankMutation.mutate();
              }}
            >
              <label>
                <span>{translate(language, "bankNameLabel")}</span>
                <input required maxLength={120} value={bankNameInput} onChange={(e) => setBankNameInput(e.target.value)} />
              </label>
              <label>
                <span>{translate(language, "accountNameLabel")}</span>
                <input required maxLength={160} value={bankAccountNameInput} onChange={(e) => setBankAccountNameInput(e.target.value)} />
              </label>
              <label>
                <span>{translate(language, "accountNumberLabel")}</span>
                <input required maxLength={64} value={bankAccountNumberInput} onChange={(e) => setBankAccountNumberInput(e.target.value)} />
              </label>
              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <button className="primary-button" type="submit" disabled={addBankMutation.isPending}>
                  {translate(language, "addBankAccountBtn")}
                </button>
              </div>
              {bankError && <p className="inline-error" role="alert">{bankError}</p>}
            </form>
          )}
          {bankAccounts.length === 0 ? (
            <p className="billing-empty">{text("No company bank accounts configured yet.", "የኩባንያ ባንክ ሂሳቦች ገና አልተመዘገቡም።")}</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{translate(language, "bankNameLabel")}</th>
                    <th>{translate(language, "accountNameLabel")}</th>
                    <th>{translate(language, "accountNumberLabel")}</th>
                    <th>{translate(language, "status")}</th>
                    {canManage && <th>{translate(language, "actions")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {bankAccounts.map((acc) => (
                    <tr key={acc.id}>
                      <td><strong>{acc.bankName}</strong></td>
                      <td>{acc.accountName}</td>
                      <td><code>{acc.accountNumber}</code></td>
                      <td><StatusBadge label={acc.isActive ? text("Active", "ንቁ") : text("Inactive", "ቦዝኗል")} tone={acc.isActive ? "emerald" : "slate"} /></td>
                      {canManage && (
                        <td>
                          <button
                            type="button"
                            className="secondary-button"
                            disabled={toggleBankMutation.isPending}
                            onClick={() => toggleBankMutation.mutate({ id: acc.id, isActive: !acc.isActive })}
                          >
                            {translate(language, "toggleActiveBtn")}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === "invoices" && (
        <>
          {canManage && (ordersForDeposit.length > 0 || ordersForFinal.length > 0) && (
            <section className="content-card billing-section">
              <div className="card-heading">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <FilePlus2 size={18} />
                  <h3>{text("Orders ready to invoice", "ደረሰኝ የሚቆረጥላቸው ትዕዛዞች")}</h3>
                </div>
              </div>
              <div className="compact-action-list">
                {ordersForDeposit.map((order) => (
                  <div className="billing-draft-row" key={`${order.id}-deposit`}>
                    <span>
                      <strong>{order.orderNumber}</strong> · {order.client.name} ·{" "}
                      <StatusBadge label={text("Deposit invoice", "ቅድመ ክፍያ ደረሰኝ")} tone="amber" icon="clock" />
                    </span>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setIssueTarget({ order, kind: "DEPOSIT" })}
                    >
                      {text("Issue invoice", "ደረሰኝ ያዘጋጁ")}
                    </button>
                  </div>
                ))}
                {ordersForFinal.map((order) => (
                  <div className="billing-draft-row" key={`${order.id}-final`}>
                    <span>
                      <strong>{order.orderNumber}</strong> · {order.client.name} ·{" "}
                      <StatusBadge label={text("Final invoice", "የመጨረሻ ደረሰኝ")} tone="slate" icon="clock" />
                    </span>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setIssueTarget({ order, kind: "FINAL" })}
                    >
                      {text("Issue invoice", "ደረሰኝ ያዘጋጁ")}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="content-card billing-section">
            <div className="card-heading">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <ShieldCheck size={18} />
                <h3>{text("Outstanding invoices", "ያልተከፈሉ ደረሰኞች")}</h3>
              </div>
              <small>
                {text("0–30d", "0–30ቀ")}: {money(overview.aging.current)} · {text(">30d", ">30ቀ")}:{" "}
                {money((Number(overview.aging.days31To60) + Number(overview.aging.days61To90) + Number(overview.aging.over90)).toFixed(2))}
              </small>
            </div>
            {openInvoices.length === 0 ? (
              <p className="billing-empty">{text("No outstanding invoices.", "ያልተከፈሉ ደረሰኞች የሉም።")}</p>
            ) : (
              <>
                <div className="table-scroll desktop-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{translate(language, "invoiceNumber")}</th>
                        <th>{translate(language, "orderNumber")} / {translate(language, "client")}</th>
                        <th>{translate(language, "invoiceKind")}</th>
                        <th>{text("Balance due", "ቀሪ ክፍያ")}</th>
                        <th>{text("Aging", "እድሜ")}</th>
                        <th>{translate(language, "actions")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoicePagination.pagedItems.map((invoice) => (
                        <tr key={invoice.id}>
                          <td><strong>{invoice.invoiceNumber}</strong></td>
                          <td>
                            <span>{invoice.orderNumber}</span>
                            <small className="table-subline">{invoice.clientName}</small>
                          </td>
                          <td>
                            <StatusBadge
                              label={invoice.kind === "DEPOSIT" ? text("Deposit", "ቅድመ ክፍያ") : text("Final", "የመጨረሻ")}
                              tone="slate"
                            />
                          </td>
                          <td><strong>{money(invoice.balanceDue)}</strong></td>
                          <td>
                            <StatusBadge
                              label={`${invoice.agingDays} ${text("days", "ቀናት")}`}
                              tone={invoice.agingDays > 30 ? "crimson" : invoice.agingDays > 15 ? "amber" : "neutral"}
                              icon={invoice.agingDays > 30 ? "warning" : "none"}
                            />
                          </td>
                          <td>
                            {canManage && Number(invoice.availableToCollect) > 0 && (
                              <button type="button" className="primary-button" onClick={() => setPaymentTarget(invoice)}>
                                {text("Record payment", "ክፍያ መዝግብ")}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mobile-summary-list">
                  {invoicePagination.pagedItems.map((invoice) => (
                    <article className="mobile-summary-card" key={`mobile-inv-${invoice.id}`}>
                      <div className="mobile-summary-top">
                        <div>
                          <strong>{invoice.invoiceNumber} · {invoice.orderNumber}</strong>
                          <small className="table-subline">{invoice.clientName}</small>
                        </div>
                        <StatusBadge
                          label={`${invoice.agingDays} ${text("days", "ቀናት")}`}
                          tone={invoice.agingDays > 30 ? "crimson" : "neutral"}
                        />
                      </div>
                      <div className="mobile-summary-meta">
                        <span>{money(invoice.balanceDue)}</span>
                        <span>{invoice.kind === "DEPOSIT" ? text("Deposit", "ቅድመ ክፍያ") : text("Final", "የመጨረሻ")}</span>
                      </div>
                      {canManage && Number(invoice.availableToCollect) > 0 && (
                        <button type="button" className="primary-button" onClick={() => setPaymentTarget(invoice)}>
                          {text("Record payment", "ክፍያ መዝግብ")}
                        </button>
                      )}
                    </article>
                  ))}
                </div>
                <PaginationBar
                  language={language}
                  page={invoicePagination.page}
                  totalPages={invoicePagination.totalPages}
                  onPageChange={invoicePagination.setPage}
                />
              </>
            )}
          </section>
        </>
      )}

      {activeTab === "payments" && (
        <section className="content-card billing-section">
          <div className="card-heading">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <RotateCcw size={18} />
              <h3>{text("Payment history", "የክፍያ ታሪክ")}</h3>
            </div>
          </div>
          {paymentHistory.length === 0 ? (
            <p className="billing-empty">{text("No payments have been recorded.", "እስካሁን ክፍያ አልተመዘገበም።")}</p>
          ) : (
            <>
              <div className="table-scroll desktop-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{translate(language, "date")}</th>
                      <th>{translate(language, "invoiceNumber")} / {translate(language, "client")}</th>
                      <th>{text("Method", "ዘዴ")}</th>
                      <th>{text("Amount", "መጠን")}</th>
                      <th>{text("Receipt / Ref", "ደረሰኝ / ማጣቀሻ")}</th>
                      <th>{translate(language, "actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paymentPagination.pagedItems.map((payment) => (
                      <tr key={payment.id}>
                        <td>{payment.receivedAt.slice(0, 10)}</td>
                        <td>
                          <strong>{payment.orderNumber} · {payment.invoiceNumber}</strong>
                          <small className="table-subline">{payment.clientName}</small>
                        </td>
                        <td>
                          <StatusBadge label={payment.method.replace(/_/g, " ")} tone="slate" />
                        </td>
                        <td>
                          <strong>{money(payment.amount)}</strong>
                          {(payment.vatAmount || payment.withholdingAmount) && (
                            <small className="table-subline">
                              {payment.vatAmount ? `${text("VAT", "ተ.እ.ታ")} ${money(payment.vatAmount)}` : ""}
                              {payment.withholdingAmount ? ` · ${text("WHT", "ቅድመ ግብር")} ${money(payment.withholdingAmount)}` : ""}
                            </small>
                          )}
                        </td>
                        <td>
                          <span>{payment.fiscalReceiptNumber ? `#${payment.fiscalReceiptNumber}` : (payment.reference ?? "—")}</span>
                          {payment.cheque && <small className="table-subline">{payment.cheque.chequeNumber}</small>}
                        </td>
                        <td>
                          <div className="inventory-row-actions">
                            {payment.receiptUrl && (
                              <button
                                className="secondary-button"
                                type="button"
                                onClick={() => void openProtectedFile(payment.receiptUrl!, payment.receiptOriginalName ?? undefined)}
                              >
                                {text("Receipt", "ደረሰኝ")}
                              </button>
                            )}
                            <button className="secondary-button" type="button" onClick={() => setPrintPayment(payment)}>
                              <Printer size={14} /> {text("Print voucher", "ቫውቸር")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mobile-summary-list">
                {paymentPagination.pagedItems.map((payment) => (
                  <article className="mobile-summary-card" key={`mobile-pay-${payment.id}`}>
                    <div className="mobile-summary-top">
                      <div>
                        <strong>{money(payment.amount)}</strong>
                        <small className="table-subline">{payment.orderNumber} · {payment.clientName}</small>
                      </div>
                      <StatusBadge label={payment.method.replace(/_/g, " ")} tone="slate" />
                    </div>
                    <div className="mobile-summary-meta">
                      <span>{payment.receivedAt.slice(0, 10)}</span>
                      <span>{payment.fiscalReceiptNumber ? `#${payment.fiscalReceiptNumber}` : (payment.reference ?? "—")}</span>
                    </div>
                    <div className="inventory-row-actions">
                      {payment.receiptUrl && (
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => void openProtectedFile(payment.receiptUrl!, payment.receiptOriginalName ?? undefined)}
                        >
                          {text("Receipt", "ደረሰኝ")}
                        </button>
                      )}
                      <button className="secondary-button" type="button" onClick={() => setPrintPayment(payment)}>
                        <Printer size={14} /> {text("Print voucher", "ቫውቸር")}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              <PaginationBar
                language={language}
                page={paymentPagination.page}
                totalPages={paymentPagination.totalPages}
                onPageChange={paymentPagination.setPage}
              />
            </>
          )}
        </section>
      )}

      {activeTab === "cheques" && (
        <section className="content-card billing-section">
          <div className="card-heading">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <RotateCcw size={18} />
              <h3>{text("Cheques", "ቼኮች")}</h3>
            </div>
          </div>
          {chequePayments.length === 0 ? (
            <p className="billing-empty">{text("No cheque payments recorded.", "የቼክ ክፍያዎች የሉም።")}</p>
          ) : (
            <>
              <div className="compact-action-list">
                {chequePagination.pagedItems.map((payment) => (
                  <div className="billing-payment-row" key={`cheque-${payment.id}`}>
                    <div>
                      <strong>{payment.cheque!.chequeNumber} · {payment.cheque!.bankName} · {money(payment.amount)}</strong>
                      <span>{payment.orderNumber} · {payment.clientName} · {payment.invoiceNumber}</span>
                      <StatusBadge
                        label={payment.chequeStatus.replace(/_/g, " ")}
                        tone={
                          payment.chequeStatus === "CLEARED"
                            ? "emerald"
                            : payment.chequeStatus === "BOUNCED"
                              ? "crimson"
                              : "amber"
                        }
                        icon={payment.chequeStatus === "CLEARED" ? "done" : payment.chequeStatus === "BOUNCED" ? "danger" : "clock"}
                      />
                    </div>
                    {canManage && payment.cheque && !["CLEARED", "BOUNCED"].includes(payment.chequeStatus) && (
                      <ChequeActions cheque={payment.cheque} language={language} onSuccess={invalidateWithToast} />
                    )}
                  </div>
                ))}
              </div>
              <PaginationBar
                language={language}
                page={chequePagination.page}
                totalPages={chequePagination.totalPages}
                onPageChange={chequePagination.setPage}
              />
            </>
          )}
        </section>
      )}

      {activeTab === "credit" && canAuthorizeCredit && (
        <section className="content-card billing-section">
          <div className="card-heading">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <ShieldCheck size={18} />
              <h3>{text("Order credit authorization", "የትዕዛዝ ብድር ፈቃድ")}</h3>
            </div>
          </div>
          <section className="billing-aging-grid" aria-label={text("Receivable aging", "የተቀባይ እድሜ")}>
            {[
              [text("0–30 days", "0–30 ቀናት"), overview.aging.current],
              [text("31–60 days", "31–60 ቀናት"), overview.aging.days31To60],
              [text("61–90 days", "61–90 ቀናት"), overview.aging.days61To90],
              [text("Over 90 days", "ከ90 ቀናት በላይ"), overview.aging.over90],
            ].map(([label, amount]) => (
              <article className="content-card billing-aging-card" key={label}>
                <span>{label}</span>
                <strong>{money(amount)}</strong>
              </article>
            ))}
          </section>
          {creditQueue.length === 0 ? (
            <p className="billing-empty">{text("No active orders eligible for credit.", "ለብድር ፈቃድ የሚቀርቡ ትዕዛዞች የሉም።")}</p>
          ) : (
            <>
              <div className="compact-action-list">
                {creditPagination.pagedItems.map((order) => {
                  const activeCredit = order.creditAuthorizations.reduce((total, item) => total + Number(item.amount), 0);
                  return (
                    <div className="billing-draft-row" key={order.id}>
                      <div>
                        <strong>{order.orderNumber} · {order.client.name}</strong>
                        <small className="table-subline">
                          {text("Order total", "ጠቅላላ")}: {money(order.totalAmount)} · {text("Credit limit", "የብድር ገደብ")}: {money(order.client.creditLimit)}
                          {activeCredit > 0 ? ` · ${text("Authorized", "የተፈቀደ")}: ${money(activeCredit.toFixed(2))}` : ""}
                        </small>
                      </div>
                      {activeCredit >= Number(order.totalAmount) ? (
                        <StatusBadge label={text("Authorized", "የተፈቀደ")} tone="emerald" icon="done" />
                      ) : Number(order.client.creditLimit) <= 0 ? (
                        <StatusBadge label={text("No credit limit", "የብድር ገደብ የለም")} tone="neutral" />
                      ) : (
                        <button type="button" className="secondary-button" onClick={() => setCreditTarget(order)}>
                          {text("Authorize credit", "ብድር ፍቀድ")}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              <PaginationBar
                language={language}
                page={creditPagination.page}
                totalPages={creditPagination.totalPages}
                onPageChange={creditPagination.setPage}
              />
            </>
          )}
        </section>
      )}

      {activeTab === "deliveries" && (
        <>
          <section className="content-card billing-section">
            <div className="card-heading">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Send size={18} />
                <h3>{text("Dispatch and signed delivery", "ማድረስ እና የተፈረመ ርክክብ")}</h3>
              </div>
            </div>
            {deliveryQueue.length === 0 ? (
              <p className="billing-empty">{text("No orders waiting for dispatch.", "ለማድረስ የሚጠባበቁ ትዕዛዞች የሉም።")}</p>
            ) : (
              <>
                <div className="compact-action-list">
                  {deliveryPagination.pagedItems.map((order) => (
                    <DeliveryOrderSummaryRow
                      key={order.id}
                      order={order}
                      invoices={overview.invoices.filter((invoice) => invoice.orderId === order.id)}
                      canManage={canManage}
                      language={language}
                      onSuccess={invalidateWithToast}
                      onOpenDrawer={() => setDeliveryTarget(order)}
                      onToggleHold={() => {
                        if (order.paymentHold) {
                          holdMutation.mutate({ orderId: order.id, hold: false });
                        } else {
                          setHoldReason("");
                          setHoldTarget(order);
                        }
                      }}
                    />
                  ))}
                </div>
                <PaginationBar
                  language={language}
                  page={deliveryPagination.page}
                  totalPages={deliveryPagination.totalPages}
                  onPageChange={deliveryPagination.setPage}
                />
              </>
            )}
          </section>

          <section className="content-card billing-section">
            <div className="card-heading">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Printer size={18} />
                <h3>{text("Recent signed deliveries", "የቅርብ የተፈረሙ ርክክቦች")}</h3>
              </div>
            </div>
            {overview.recentDeliveries.length === 0 ? (
              <p className="billing-empty">{text("No completed deliveries yet.", "የተጠናቀቁ ርክክቦች የሉም።")}</p>
            ) : overview.recentDeliveries.map((delivery) => (
              <div className="billing-draft-row" key={delivery.id}>
                <span>{delivery.orderNumber} · {delivery.clientName} · {delivery.recipientName} · {delivery.deliveredAt?.slice(0, 10)}</span>
                <button className="secondary-button" type="button" onClick={() => setPrintDeliveryId(delivery.id)}>
                  <Printer size={15} /> {text("Print note", "ማስታወሻ አትም")}
                </button>
              </div>
            ))}
          </section>
        </>
      )}

      {activeTab === "cancelled" && overview.cancelledOrders && overview.cancelledOrders.length > 0 && (
        <section className="content-card billing-section">
          <div className="card-heading">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <RotateCcw size={18} />
              <h3>{text("Cancelled order settlements", "የተሰረዙ ትዕዛዞች ክፍያ ውሳኔ")}</h3>
            </div>
          </div>
          <div className="compact-action-list">
            {overview.cancelledOrders.map((order) => (
              order.settlement ? (
                <div className="billing-payment-row" key={order.id}>
                  <div>
                    <strong>{order.orderNumber} · {order.clientName} · {money(order.settlement.amount)} ({order.settlement.decision})</strong>
                    <span>{order.settlement.reason}</span>
                    <small>{order.settlement.decidedBy} · {order.settlement.decidedAt.slice(0, 10)}{order.settlement.reference ? ` · ${order.settlement.reference}` : ""}</small>
                  </div>
                  <StatusBadge label={text("Recorded", "ተመዝግቧል")} tone="emerald" icon="done" />
                </div>
              ) : (
                <div className="billing-draft-row" key={order.id}>
                  <span>{order.orderNumber} · {order.clientName} · {text("Settled payments", "የተከፈለ መጠን")}: {money(order.settledAmount)}</span>
                  {canManage ? (
                    <button type="button" className="secondary-button" onClick={() => setSettlementTarget(order)}>
                      {text("Record settlement", "ውሳኔ መዝግብ")}
                    </button>
                  ) : (
                    <StatusBadge label={text("Pending decision", "ውሳኔ በመጠባበቅ ላይ")} tone="amber" icon="clock" />
                  )}
                </div>
              )
            ))}
          </div>
        </section>
      )}

      <ActionDrawer
        open={issueTarget !== null}
        title={issueTarget?.kind === "DEPOSIT" ? text("Deposit invoice", "ቅድመ ክፍያ ደረሰኝ") : text("Final invoice", "የመጨረሻ ደረሰኝ")}
        closeLabel={translate(language, "closeDialog")}
        onClose={() => setIssueTarget(null)}
      >
        {issueTarget && (
          <IssueInvoiceForm
            order={issueTarget.order}
            kind={issueTarget.kind}
            language={language}
            onSuccess={async () => {
              setIssueTarget(null);
              await invalidateWithToast();
            }}
          />
        )}
      </ActionDrawer>

      <ActionDrawer
        open={paymentTarget !== null}
        title={paymentTarget ? `${text("Record payment", "ክፍያ መዝግብ")} · ${paymentTarget.invoiceNumber}` : ""}
        subtitle={paymentTarget ? `${paymentTarget.orderNumber} · ${paymentTarget.clientName}` : undefined}
        closeLabel={translate(language, "closeDialog")}
        onClose={() => setPaymentTarget(null)}
      >
        {paymentTarget && (
          <PaymentForm
            invoice={paymentTarget}
            bankAccounts={bankAccounts.filter((acc) => acc.isActive)}
            staffMembers={staffMembers}
            language={language}
            onSuccess={async () => {
              setPaymentTarget(null);
              await invalidateWithToast();
            }}
          />
        )}
      </ActionDrawer>

      <ActionDrawer
        open={holdTarget !== null}
        title={holdTarget ? `${translate(language, "paymentHoldBtn")} · ${holdTarget.orderNumber}` : ""}
        closeLabel={translate(language, "closeDialog")}
        onClose={() => setHoldTarget(null)}
      >
        {holdTarget && (
          <form
            className="page-stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!holdReason.trim()) return;
              holdMutation.mutate({ orderId: holdTarget.id, hold: true, reason: holdReason.trim() });
            }}
          >
            <label className="workflow-field">
              <span>{translate(language, "paymentHoldReasonLabel")}</span>
              <textarea
                required
                rows={3}
                maxLength={500}
                value={holdReason}
                onChange={(e) => setHoldReason(e.target.value)}
                placeholder={translate(language, "actionNotesPlaceholder")}
              />
            </label>
            <div className="form-actions">
              <button type="button" className="secondary-button" onClick={() => setHoldTarget(null)}>{translate(language, "cancel")}</button>
              <button type="submit" className="primary-button" disabled={!holdReason.trim() || holdMutation.isPending}>
                <Lock size={14} /> {translate(language, "paymentHoldBtn")}
              </button>
            </div>
          </form>
        )}
      </ActionDrawer>

      <ActionDrawer
        open={creditTarget !== null}
        title={creditTarget ? `${text("Authorize credit", "ብድር ፍቀድ")} · ${creditTarget.orderNumber}` : ""}
        closeLabel={translate(language, "closeDialog")}
        onClose={() => setCreditTarget(null)}
      >
        {creditTarget && (
          <CreditAuthorizationForm
            order={creditTarget}
            language={language}
            onSuccess={async () => {
              setCreditTarget(null);
              await invalidateWithToast();
            }}
          />
        )}
      </ActionDrawer>

      <ActionDrawer
        open={deliveryTarget !== null}
        title={deliveryTarget ? `${text("Dispatch and signed delivery", "ማድረስ እና የተፈረመ ርክክብ")} · ${deliveryTarget.orderNumber}` : ""}
        closeLabel={translate(language, "closeDialog")}
        onClose={() => setDeliveryTarget(null)}
      >
        {deliveryTarget && (
          <DeliveryOrderCard
            order={deliveryTarget}
            invoices={overview.invoices.filter((invoice) => invoice.orderId === deliveryTarget.id)}
            canManage={canManage}
            canCloseEarly={canManage && isManager}
            language={language}
            onSuccess={invalidateWithToast}
            onPrint={(id) => {
              setDeliveryTarget(null);
              setPrintDeliveryId(id);
            }}
          />
        )}
      </ActionDrawer>

      <ActionDrawer
        open={settlementTarget !== null}
        title={settlementTarget ? `${text("Record settlement", "ውሳኔ መዝግብ")} · ${settlementTarget.orderNumber}` : ""}
        closeLabel={translate(language, "closeDialog")}
        onClose={() => setSettlementTarget(null)}
      >
        {settlementTarget && (
          <CancellationSettlementForm
            order={settlementTarget}
            language={language}
            onSuccess={async () => {
              setSettlementTarget(null);
              await invalidateWithToast();
            }}
          />
        )}
      </ActionDrawer>

      {printDeliveryId && (
        <DeliveryPrint
          deliveryId={printDeliveryId}
          language={language}
          onClose={() => setPrintDeliveryId(null)}
        />
      )}
      {printPayment && (
        <PaymentVoucherPrint
          payment={printPayment}
          language={language}
          onClose={() => setPrintPayment(null)}
        />
      )}
    </div>
  );
}

function CancellationSettlementForm({
  order,
  language,
  onSuccess,
}: {
  order: NonNullable<BillingOverview["cancelledOrders"]>[number];
  language: Language;
  onSuccess: () => Promise<void>;
}) {
  const text = useBillingText(language);
  const [decision, setDecision] = useState<"REFUND" | "RETAINED">("REFUND");
  const [amount, setAmount] = useState(order.settledAmount);
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: () => apiClient.request(
      `/billing/orders/${encodeURIComponent(order.id)}/cancellation-settlement`,
      {
        method: "POST",
        body: JSON.stringify({
          decision,
          amount,
          ...(reference.trim() ? { reference: reference.trim() } : {}),
          reason: reason.trim(),
        }),
      },
    ),
    onSuccess: async () => {
      setReference("");
      setReason("");
      setError("");
      await onSuccess();
    },
    onError: (cause) => setError(errorText(cause, text("Could not save settlement.", "ውሳኔውን ማስቀመጥ አልተቻለም።"))),
  });

  return (
    <form
      className="billing-order-form"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <div className="billing-order-summary">
        <strong>{order.orderNumber} · {order.clientName}</strong>
        <span>{text("Settled payments", "የተከፈለ መጠን")}: {money(order.settledAmount)} · {text("Order total", "ጠቅላላ")}: {money(order.totalAmount)}</span>
      </div>
      <label>
        <span>{text("Decision", "ውሳኔ")}</span>
        <select value={decision} onChange={(event) => setDecision(event.target.value as "REFUND" | "RETAINED")}>
          <option value="REFUND">{text("Refund to client", "ለደንበኛ ተመላሽ")}</option>
          <option value="RETAINED">{text("Retained (forfeited)", "የተያዘ ክፍያ")}</option>
        </select>
      </label>
      <label>
        <span>{text("Amount", "መጠን")}</span>
        <input required inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </label>
      <label>
        <span>{text("Reference", "ማጣቀሻ")}</span>
        <input value={reference} onChange={(event) => setReference(event.target.value)} />
      </label>
      <label>
        <span>{text("Reason", "ምክንያት")}</span>
        <input required minLength={3} value={reason} onChange={(event) => setReason(event.target.value)} />
      </label>
      {error && <p className="inline-form-error" role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={mutation.isPending || !reason.trim()}>
        {text("Record settlement", "ውሳኔ መዝግብ")}
      </button>
    </form>
  );
}

function IssueInvoiceForm({
  order,
  kind,
  language,
  onSuccess,
}: {
  order: BillingOrder;
  kind: "DEPOSIT" | "FINAL";
  language: Language;
  onSuccess: () => Promise<void>;
}) {
  const text = useBillingText(language);
  const isFullUpfront = kind === "DEPOSIT" && order.paymentTerms === "FULL_UPFRONT";
  const orderTotalNum = Math.max(0, Number(order.totalAmount));
  const [amount, setAmount] = useState(() =>
    kind !== "DEPOSIT"
      ? order.totalAmount
      : isFullUpfront
        ? order.totalAmount
        : (orderTotalNum * 0.5).toFixed(2),
  );
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setAmount(
      kind !== "DEPOSIT"
        ? order.totalAmount
        : isFullUpfront
          ? order.totalAmount
          : (orderTotalNum * 0.5).toFixed(2),
    );
  }, [order.id, order.totalAmount, kind, isFullUpfront, orderTotalNum]);
  const amountNum = Number(amount || 0);
  const invalidDeposit = kind === "DEPOSIT" && (amountNum <= 0 || amountNum > orderTotalNum + 0.001);
  const remainingForFinal = Math.max(0, orderTotalNum - amountNum);
  const mutation = useMutation({
    mutationFn: () => apiClient.request(`/billing/orders/${encodeURIComponent(order.id)}/invoices/${kind.toLowerCase()}`, {
      method: "POST",
      body: JSON.stringify({
        ...(kind === "DEPOSIT" ? { amount } : {}),
        dueAt: dueAt || null,
      }),
    }),
    onSuccess: async () => {
      setAmount("");
      setDueAt("");
      setError("");
      await onSuccess();
    },
    onError: (cause) => setError(errorText(cause, text("Could not issue invoice.", "ደረሰኙን ማዘጋጀት አልተቻለም።"))),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalidDeposit) return;
    mutation.mutate();
  }

  return (
    <form className="billing-order-form" onSubmit={submit}>
      <div className="billing-order-summary">
        <strong>{order.orderNumber} · {money(order.totalAmount)}</strong>
        <span>{order.client.name}</span>
        <small>
          {kind === "DEPOSIT" ? text("Deposit invoice", "ቅድመ ክፍያ ደረሰኝ") : text("Final invoice", "የመጨረሻ ደረሰኝ")}
          {isFullUpfront ? ` · ${text("Full upfront requires 100%", "ሙሉ ቅድመ ክፍያ 100% ይጠይቃል")}` : ""}
        </small>
      </div>
      {kind === "DEPOSIT" && (
        <>
          {!isFullUpfront && (
            <div className="inventory-row-actions">
              {[0.25, 0.5, 1].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className="secondary-button"
                  onClick={() => setAmount((orderTotalNum * pct).toFixed(2))}
                >
                  {Math.round(pct * 100)}%
                </button>
              ))}
            </div>
          )}
          <label>
            {text("Deposit amount", "የቅድመ ክፍያ መጠን")}
            <input
              required
              min="0.01"
              max={order.totalAmount}
              step="0.01"
              type="number"
              readOnly={isFullUpfront}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <p className="form-note">
            {text("Remaining for final invoice", "ለመጨረሻ ደረሰኝ የሚቀር")}: {money(remainingForFinal.toFixed(2))}
          </p>
        </>
      )}
      <label>
        {text("Due date (optional)", "የክፍያ ቀን (አማራጭ)")}
        <input type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
      </label>
      <button className="primary-button" type="submit" disabled={mutation.isPending || invalidDeposit}>
        {mutation.isPending ? text("Issuing…", "በማዘጋጀት ላይ…") : text("Issue invoice", "ደረሰኝ ያዘጋጁ")}
      </button>
      {error && <span className="form-error" role="alert">{error}</span>}
    </form>
  );
}

function DeliveryOrderSummaryRow({
  order,
  invoices,
  canManage,
  language,
  onSuccess,
  onOpenDrawer,
  onToggleHold,
}: {
  order: BillingOrder;
  invoices: Invoice[];
  canManage: boolean;
  language: Language;
  onSuccess: () => Promise<void>;
  onOpenDrawer: () => void;
  onToggleHold: () => void;
}) {
  const text = useBillingText(language);
  const [error, setError] = useState("");
  const [dueDateInput, setDueDateInput] = useState("");
  const hasDueAt = invoices.some((inv) => Boolean(inv.dueAt));
  const totalInvoicedSettled = invoices.reduce(
    (s, inv) => s + (Number(inv.amount) - Number(inv.balanceDue)),
    0,
  );
  const hasOutstanding = totalInvoicedSettled < Number(order.totalAmount) - 0.01;
  const needsDueDateOnReady = hasOutstanding && !hasDueAt;
  const readyMutation = useMutation({
    mutationFn: () =>
      apiClient.request(`/billing/orders/${encodeURIComponent(order.id)}/ready-for-delivery`, {
        method: "POST",
        body: JSON.stringify(
          dueDateInput ? { paymentDueDate: `${dueDateInput}T00:00:00.000Z` } : {},
        ),
      }),
    onSuccess,
    onError: (cause) => setError(errorText(cause, text("Could not mark order ready.", "ትዕዛዙን ለማድረስ ዝግጁ ማድረግ አልተቻለም።"))),
  });
  const fullyInvoiced = invoices.reduce((sum, invoice) => sum + Number(invoice.amount), 0) >= Number(order.totalAmount);
  return (
    <div className="billing-draft-row" style={{ flexDirection: "column", alignItems: "stretch", gap: "8px" }}>
      {order.paymentHold && (
        <div className="payment-hold-banner" role="alert">
          <Lock size={16} aria-hidden="true" />
          <span>
            <strong>{translate(language, "paymentHoldBannerTitle")}</strong>
            {order.paymentHoldReason ? ` — ${order.paymentHoldReason}` : ""}
          </span>
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
        <div>
          <strong>{order.orderNumber} · {order.client.name}</strong>
          <small className="table-subline">
            {order.status.replace(/_/g, " ")} · {fullyInvoiced ? text("Fully invoiced", "ሙሉ ደረሰኝ ተቆርጧል") : text("Final invoice pending", "የመጨረሻ ደረሰኝ ይቀራል")}
          </small>
          {error && <span className="form-error" role="alert">{error}</span>}
        </div>
        <div className="inventory-row-actions">
          {canManage && (
            <button
              type="button"
              className="secondary-button"
              onClick={onToggleHold}
            >
              {order.paymentHold ? <LockOpen size={14} /> : <Lock size={14} />}
              {" "}
              {order.paymentHold ? translate(language, "releaseHoldBtn") : translate(language, "paymentHoldBtn")}
            </button>
          )}
          {canManage && order.status === "PRODUCTION_COMPLETED" && (
            <>
              {needsDueDateOnReady && (
                <input
                  type="date"
                  aria-label={translate(language, "paymentDueDateLabel")}
                  title={translate(language, "paymentDueDateLabel")}
                  value={dueDateInput}
                  onChange={(e) => setDueDateInput(e.target.value)}
                />
              )}
              <button
                className="secondary-button"
                type="button"
                onClick={() => readyMutation.mutate()}
                disabled={readyMutation.isPending || !fullyInvoiced || Boolean(order.paymentHold) || (needsDueDateOnReady && !dueDateInput)}
              >
                {text("Mark ready", "ዝግጁ አድርግ")}
              </button>
            </>
          )}
          {order.status === "READY_FOR_DELIVERY" && (
            <button className="primary-button" type="button" disabled={Boolean(order.paymentHold)} onClick={onOpenDrawer}>
              {text("Dispatch / Sign off", "ርክክብ መዝግብ")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function PaymentForm({
  invoice,
  bankAccounts,
  staffMembers,
  language,
  onSuccess,
}: {
  invoice: Invoice;
  bankAccounts: BankAccountItem[];
  staffMembers: StaffMemberItem[];
  language: Language;
  onSuccess: () => Promise<void>;
}) {
  const text = useBillingText(language);
  const [method, setMethod] = useState<InvoicePayment["method"]>("CASH");
  const [amount, setAmount] = useState(invoice.availableToCollect);
  const [chequeNumber, setChequeNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [drawerName, setDrawerName] = useState("");
  const [reference, setReference] = useState("");
  const [receivedByStaffId, setReceivedByStaffId] = useState("");
  const [handedToStaffId, setHandedToStaffId] = useState("");
  const [bankAccountId, setBankAccountId] = useState("");
  const [paymentDueDate, setPaymentDueDate] = useState("");
  const [fiscalReceiptNumber, setFiscalReceiptNumber] = useState("");
  const [vatAmount, setVatAmount] = useState("");
  const [withholdingAmount, setWithholdingAmount] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setAmount(invoice.availableToCollect);
  }, [invoice.availableToCollect]);
  const collectCap = Number(invoice.availableToCollect);
  const enteredPaymentNum = Number(amount || 0);
  const remainingAfterPayment = Math.max(0, collectCap - enteredPaymentNum);
  const mutation = useMutation({
    mutationFn: async () => {
      const created = await apiClient.request<{ data: { id: string } }>(`/billing/invoices/${encodeURIComponent(invoice.id)}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount,
          method,
          ...(reference.trim() ? { reference: reference.trim() } : {}),
          ...(method === "CASH" && receivedByStaffId ? { receivedByStaffId } : {}),
          ...(method === "BANK_TRANSFER" && bankAccountId ? { bankAccountId } : {}),
          ...(method === "CHEQUE"
            ? {
                bankAccountId,
                handedToStaffId,
                cheque: {
                  chequeNumber,
                  bankName,
                  ...(drawerName.trim() ? { drawerName: drawerName.trim() } : {}),
                },
              }
            : {}),
          ...(paymentDueDate ? { paymentDueDate: `${paymentDueDate}T00:00:00.000Z` } : {}),
          fiscalReceiptNumber: fiscalReceiptNumber.trim() || undefined,
          vatAmount: vatAmount.trim() || undefined,
          withholdingAmount: withholdingAmount.trim() || undefined,
        }),
      });
      if (receiptFile && created.data?.id) {
        await uploadBinaryFile(`/billing/payments/${encodeURIComponent(created.data.id)}/receipt`, receiptFile);
      }
      return created;
    },
    onSuccess: async () => {
      setError("");
      setChequeNumber("");
      setBankName("");
      setDrawerName("");
      setReference("");
      setReceivedByStaffId("");
      setHandedToStaffId("");
      setBankAccountId("");
      setPaymentDueDate("");
      setFiscalReceiptNumber("");
      setVatAmount("");
      setWithholdingAmount("");
      setReceiptFile(null);
      await onSuccess();
    },
    onError: (cause) => setError(errorText(cause, text("Could not record payment.", "ክፍያውን መመዝገብ አልተቻለም።"))),
  });
  const invalidPaymentAmount = enteredPaymentNum <= 0 || enteredPaymentNum > collectCap + 0.001;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalidPaymentAmount) return;
    mutation.mutate();
  }
  return (
    <form className="billing-payment-form" onSubmit={submit}>
      <label>
        {text("Amount", "መጠን")}
        <input required min="0.01" max={invoice.availableToCollect} step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </label>
      <p className="form-note">
        {text("Available to collect", "መሰብሰብ የሚቻል")}: {money(invoice.availableToCollect)} ·{" "}
        {text("Remaining after payment", "ከክፍያ በኋላ የሚቀር")}: {money(remainingAfterPayment.toFixed(2))}
      </p>
      {invalidPaymentAmount && (
        <p className="inline-form-error" role="alert">
          {text("Enter an amount between 0.01 and the remaining invoice balance.", "ከ 0.01 እስከ ቀሪው የደረሰኝ መጠን ያስገቡ።")}
        </p>
      )}
      <label>
        {text("Method", "ዘዴ")}
        <select value={method} onChange={(event) => setMethod(event.target.value as InvoicePayment["method"])}>
          <option value="CASH">{text("Cash", "ጥሬ ገንዘብ")}</option>
          <option value="BANK_TRANSFER">{text("Bank transfer", "የባንክ ማስተላለፍ")}</option>
          <option value="CHEQUE">{text("Cheque", "ቼክ")}</option>
        </select>
      </label>
      {method === "CASH" && (
        <label>
          {translate(language, "receivedByStaffLabel")} · {translate(language, "required")}
          <select required value={receivedByStaffId} onChange={(e) => setReceivedByStaffId(e.target.value)}>
            <option value="">{translate(language, "chooseAction")}</option>
            {staffMembers.map((staff) => (
              <option key={staff.id} value={staff.id}>{staff.fullName} ({staff.role.replace(/_/g, " ")})</option>
            ))}
          </select>
        </label>
      )}
      {method === "BANK_TRANSFER" && (
        <>
          <label>
            {translate(language, "bankAccountLabel")} · {translate(language, "required")}
            <select required value={bankAccountId} onChange={(e) => setBankAccountId(e.target.value)}>
              <option value="">{translate(language, "chooseAction")}</option>
              {bankAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>{acc.bankName} — {acc.accountNumber}</option>
              ))}
            </select>
          </label>
          <label>
            {translate(language, "transferRefRequired")} · {translate(language, "required")}
            <input required maxLength={120} value={reference} onChange={(event) => setReference(event.target.value)} />
          </label>
        </>
      )}
      {method === "CHEQUE" && (
        <>
          <label>
            {translate(language, "bankAccountLabel")} · {translate(language, "required")}
            <select required value={bankAccountId} onChange={(e) => setBankAccountId(e.target.value)}>
              <option value="">{translate(language, "chooseAction")}</option>
              {bankAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>{acc.bankName} — {acc.accountNumber}</option>
              ))}
            </select>
          </label>
          <label>
            {translate(language, "handedToStaffLabel")} · {translate(language, "required")}
            <select required value={handedToStaffId} onChange={(e) => setHandedToStaffId(e.target.value)}>
              <option value="">{translate(language, "chooseAction")}</option>
              {staffMembers.map((staff) => (
                <option key={staff.id} value={staff.id}>{staff.fullName} ({staff.role.replace(/_/g, " ")})</option>
              ))}
            </select>
          </label>
          <label>{text("Cheque number", "የቼክ ቁጥር")}<input required maxLength={80} value={chequeNumber} onChange={(event) => setChequeNumber(event.target.value)} /></label>
          <label>{text("Issuing bank", "ቼኩ የወጣበት ባንክ")}<input required maxLength={120} value={bankName} onChange={(event) => setBankName(event.target.value)} /></label>
          <label>{text("Drawer name (optional)", "የአውጪው ስም (አማራጭ)")}<input maxLength={160} value={drawerName} onChange={(event) => setDrawerName(event.target.value)} /></label>
        </>
      )}
      {remainingAfterPayment > 0 && (
        <label>
          {translate(language, "paymentDueDateLabel")}
          <input type="date" value={paymentDueDate} onChange={(e) => setPaymentDueDate(e.target.value)} />
        </label>
      )}
      <label>{text("Fiscal receipt #", "የፊስካል ደረሰኝ ቁጥር")}<input maxLength={80} value={fiscalReceiptNumber} onChange={(event) => setFiscalReceiptNumber(event.target.value)} /></label>
      <div className="inventory-row-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={enteredPaymentNum <= 0}
          onClick={() => setVatAmount(((enteredPaymentNum * 15) / 115).toFixed(2))}
        >
          {text("15% VAT (incl.)", "15% ተ.እ.ታ (ከድምር)")}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={enteredPaymentNum <= 0}
          onClick={() => setVatAmount((enteredPaymentNum * 0.15).toFixed(2))}
        >
          {text("15% VAT", "15% ተ.እ.ታ")}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={enteredPaymentNum <= 0}
          onClick={() => {
            const base = Number(vatAmount || 0) > 0 ? enteredPaymentNum / 1.15 : enteredPaymentNum;
            setWithholdingAmount((base * 0.02).toFixed(2));
          }}
        >
          {text("2% WHT", "2% ቅድመ ግብር")}
        </button>
      </div>
      <label>{text("VAT (ETB)", "ተ.እ.ታ (ETB)")}<input min="0" step="0.01" type="number" value={vatAmount} onChange={(event) => setVatAmount(event.target.value)} /></label>
      <label>{text("Withholding (ETB)", "ቅድመ ግብር (ETB)")}<input min="0" step="0.01" type="number" value={withholdingAmount} onChange={(event) => setWithholdingAmount(event.target.value)} /></label>
      <label>{text("Receipt photo / scan (optional)", "የደረሰኝ ፎቶ (አማራጭ)")}<input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => setReceiptFile(event.target.files?.[0] ?? null)} /></label>
      <button className="primary-button" type="submit" disabled={mutation.isPending || invalidPaymentAmount}>
        {mutation.isPending ? text("Saving…", "በማስቀመጥ ላይ…") : text("Record payment", "ክፍያ መዝግብ")}
      </button>
      {error && <span className="form-error" role="alert">{error}</span>}
    </form>
  );
}

function ChequeActions({
  cheque,
  language,
  onSuccess,
}: {
  cheque: NonNullable<InvoicePayment["cheque"]>;
  language: Language;
  onSuccess: () => Promise<void>;
}) {
  const text = useBillingText(language);
  const [error, setError] = useState("");
  const [bounceOpen, setBounceOpen] = useState(false);
  const [bounceReason, setBounceReason] = useState("");
  const mutation = useMutation({
    mutationFn: (event: { type: "DEPOSITED" | "CLEARED" | "BOUNCED"; notes?: string }) => apiClient.request(`/billing/cheques/${encodeURIComponent(cheque.id)}/events`, {
      method: "POST",
      body: JSON.stringify(event),
    }),
    onSuccess: async () => {
      setError("");
      setBounceOpen(false);
      setBounceReason("");
      await onSuccess();
    },
    onError: (cause) => setError(errorText(cause, text("Could not update cheque.", "የቼኩን ሁኔታ ማዘመን አልተቻለም።"))),
  });
  const latest = cheque.events[cheque.events.length - 1]?.type ?? "RECEIVED";
  return (
    <div className="billing-cheque-actions">
      {latest === "RECEIVED" && (
        <button className="secondary-button" type="button" onClick={() => mutation.mutate({ type: "DEPOSITED" })} disabled={mutation.isPending}>
          {text("Mark deposited", "ተቀማጭ እንደሆነ ምልክት")}
        </button>
      )}
      {latest === "DEPOSITED" && (
        <>
          <button className="secondary-button" type="button" onClick={() => mutation.mutate({ type: "CLEARED" })} disabled={mutation.isPending}>
            {text("Clear", "ጸድቋል")}
          </button>
          <button className="secondary-button" type="button" onClick={() => setBounceOpen(true)} disabled={mutation.isPending}>
            {text("Bounce", "ተመልሷል")}
          </button>
        </>
      )}
      {error && <span className="form-error" role="alert">{error}</span>}
      <ConfirmDialog
        open={bounceOpen}
        title={text("Record this cheque as bounced?", "ይህን ቼክ እንደተመለሰ ይመዝግቡ?")}
        description={text("Enter the bank return reason to reverse this payment and restore the balance.", "ክፍያውን ለመመለስ እና ቀሪ ሂሳቡን ለማስተካከል የቼኩን መመለስ ምክንያት ያስገቡ።")}
        confirmLabel={text("Bounce", "ተመልሷል")}
        cancelLabel={translate(language, "cancel")}
        tone="danger"
        busy={mutation.isPending}
        onCancel={() => setBounceOpen(false)}
        onConfirm={() => {
          const reason = bounceReason.trim();
          if (!reason) {
            setError(text("A reason is required to reverse a bounced cheque.", "የተመለሰ ቼክን ለመመለስ ምክንያት ያስፈልጋል።"));
            return;
          }
          mutation.mutate({ type: "BOUNCED", notes: reason });
        }}
      >
        <label style={{ display: "grid", gap: "6px" }}>
          <span>{text("Reason for bounce", "የቼኩ መመለስ ምክንያት")}</span>
          <input required value={bounceReason} onChange={(event) => setBounceReason(event.target.value)} />
        </label>
      </ConfirmDialog>
    </div>
  );
}

function CreditAuthorizationForm({
  order,
  language,
  onSuccess,
}: {
  order: BillingOrder;
  language: Language;
  onSuccess: () => Promise<void>;
}) {
  const text = useBillingText(language);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: () => apiClient.request(`/billing/orders/${encodeURIComponent(order.id)}/credit-authorizations`, {
      method: "POST",
      body: JSON.stringify({ amount, reason }),
    }),
    onSuccess: async () => {
      setAmount("");
      setReason("");
      setError("");
      await onSuccess();
    },
    onError: (cause) => setError(errorText(cause, text("Could not authorize credit.", "የብድር ፈቃድ መስጠት አልተቻለም።"))),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }
  const activeCredit = order.creditAuthorizations.reduce((total, item) => total + Number(item.amount), 0);
  if (activeCredit >= Number(order.totalAmount)) {
    return (
      <article className="billing-credit-record">
        <div className="billing-order-summary">
          <strong>{order.orderNumber} · {order.client.name}</strong>
          <small>{text("Authorized", "የተፈቀደ")}: {money(activeCredit.toFixed(2))}</small>
          {order.creditAuthorizations.map((authorization) => (
            <small key={authorization.id}>
              {authorization.reason} · {authorization.authorizedBy}
            </small>
          ))}
        </div>
      </article>
    );
  }
  if (Number(order.client.creditLimit) <= 0) {
    return (
      <article className="billing-credit-record">
        <div className="billing-order-summary">
          <strong>{order.orderNumber} · {order.client.name}</strong>
          <small>{text("No client credit limit is configured.", "ለደንበኛው የብድር ገደብ አልተዘጋጀም።")}</small>
        </div>
      </article>
    );
  }
  return (
    <form className="billing-order-form" onSubmit={submit}>
      <div className="billing-order-summary">
        <strong>{order.orderNumber}</strong>
        <span>{order.client.name}</span>
        <small>{text("Credit limit", "የብድር ገደብ")}: {money(order.client.creditLimit)}</small>
        {order.creditAuthorizations.map((authorization) => (
          <small key={authorization.id}>
            {text("Already authorized", "አስቀድሞ የተፈቀደ")}: {money(authorization.amount)} · {authorization.reason}
          </small>
        ))}
      </div>
      {(() => {
        const remainingCreditCap = Math.max(0, Math.min(Number(order.client.creditLimit), Number(order.totalAmount) - activeCredit));
        const creditNum = Number(amount || 0);
        const invalidCredit = creditNum <= 0 || creditNum > remainingCreditCap + 0.001;
        return (
          <>
            <label>
              {text("Amount to authorize", "የሚፈቀድ መጠን")}
              <input required min="0.01" max={remainingCreditCap.toFixed(2)} step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>
            <div className="inventory-row-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setAmount(remainingCreditCap.toFixed(2))}
              >
                {text("Max eligible", "ከፍተኛው የሚፈቀድ")} ({money(remainingCreditCap.toFixed(2))})
              </button>
            </div>
            <label>{text("Reason", "ምክንያት")}<input required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
            <button className="primary-button" type="submit" disabled={mutation.isPending || invalidCredit}>
              {text("Authorize", "ፍቀድ")}
            </button>
          </>
        );
      })()}
      {error && <span className="form-error" role="alert">{error}</span>}
    </form>
  );
}

function DeliveryOrderCard({
  order,
  invoices,
  canManage,
  canCloseEarly,
  language,
  onSuccess,
  onPrint,
}: {
  order: BillingOrder;
  invoices: Invoice[];
  canManage: boolean;
  canCloseEarly: boolean;
  language: Language;
  onSuccess: () => Promise<void>;
  onPrint: (id: string) => void;
}) {
  const text = useBillingText(language);
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const [closeReason, setCloseReason] = useState("");
  const readyMutation = useMutation({
    mutationFn: () => apiClient.request(`/billing/orders/${encodeURIComponent(order.id)}/ready-for-delivery`, { method: "POST" }),
    onSuccess: onSuccess,
    onError: (cause) => setError(errorText(cause, text("Could not mark order ready.", "ትዕዛዙን ለማድረስ ዝግጁ ማድረግ አልተቻለም።"))),
  });
  const closeEarlyMutation = useMutation({
    mutationFn: () => apiClient.request(`/billing/orders/${encodeURIComponent(order.id)}/close-with-reason`, {
      method: "POST",
      body: JSON.stringify({ reason: closeReason.trim() }),
    }),
    onSuccess: async () => {
      setCloseReason("");
      setError("");
      await onSuccess();
    },
    onError: (cause) => setError(errorText(cause, text("Could not close order.", "ትዕዛዙን መዝጋት አልተቻለም።"))),
  });
  const hasDeposit = invoices.some((invoice) => invoice.kind === "DEPOSIT");
  const fullyInvoiced = invoices.reduce((sum, invoice) => sum + Number(invoice.amount), 0) >= Number(order.totalAmount);
  return (
    <article className="billing-delivery-order">
      <div className="billing-order-summary">
        <strong>{order.orderNumber}</strong>
        <span>{order.client.name} · {order.status.replace(/_/g, " ")}</span>
        <small>
          {hasDeposit ? text("Deposit", "ቅድመ ክፍያ") : text("No deposit", "ቅድመ ክፍያ የለም")} ·{" "}
          {fullyInvoiced ? text("Order fully invoiced", "ሙሉ ደረሰኝ ተቆርጧል") : text("Final invoice pending", "የመጨረሻ ደረሰኝ ይቀራል")}
        </small>
      </div>
      {canManage && order.status === "PRODUCTION_COMPLETED" && (
        <button className="secondary-button" type="button" onClick={() => readyMutation.mutate()} disabled={readyMutation.isPending || !fullyInvoiced}>
          {text("Mark ready for delivery", "ለርክክብ ዝግጁ አድርግ")}
        </button>
      )}
      {canManage && order.status === "READY_FOR_DELIVERY" && (
        <>
          <DeliveryDraftForm
            order={order}
            language={language}
            onSuccess={async () => {
              await onSuccess();
              await queryClient.invalidateQueries({ queryKey: ["billing", "delivery"] });
            }}
            onPrint={onPrint}
          />
          {canCloseEarly && (
            <form
              className="billing-order-form"
              onSubmit={(event) => {
                event.preventDefault();
                closeEarlyMutation.mutate();
              }}
            >
              <label>
                <span>{text("Close partially delivered order (with reason)", "በከፊል የተላለፈውን ትዕዛዝ በምክንያት ዝጋ")}</span>
                <input
                  required
                  minLength={5}
                  maxLength={1000}
                  placeholder={text("Reason no remaining units will ship...", "ቀሪ ዕቃዎች የማይላኩበት ምክንያት...")}
                  value={closeReason}
                  onChange={(event) => setCloseReason(event.target.value)}
                />
              </label>
              <button
                className="secondary-button"
                type="submit"
                disabled={closeEarlyMutation.isPending || closeReason.trim().length < 5}
              >
                {text("Close order", "ትዕዛዝ ዝጋ")}
              </button>
            </form>
          )}
        </>
      )}
      {error && <span className="form-error" role="alert">{error}</span>}
    </article>
  );
}

function DeliveryDraftForm({
  order,
  language,
  onSuccess,
  onPrint,
}: {
  order: BillingOrder;
  language: Language;
  onSuccess: () => Promise<void>;
  onPrint: (id: string) => void;
}) {
  const text = useBillingText(language);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [activeDeliveryId, setActiveDeliveryId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => apiClient.request(`/billing/deliveries/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
    onSuccess: onSuccess,
    onError: (cause) => setError(errorText(cause, text("Could not cancel delivery draft.", "የርክክብ ረቂቅን መሰረዝ አልተቻለም።"))),
  });
  const mutation = useMutation({
    mutationFn: () => apiClient.request<{ data: { id: string } }>(`/billing/orders/${encodeURIComponent(order.id)}/deliveries`, {
      method: "POST",
      body: JSON.stringify({
        recipientName,
        ...(recipientPhone.trim() ? { recipientPhone: recipientPhone.trim() } : {}),
        lines: order.lines
          .filter((line) => Number(quantities[line.id] ?? 0) > 0)
          .map((line) => ({ orderLineId: line.id, quantity: quantities[line.id] })),
      }),
    }),
    onSuccess: async (result) => {
      setActiveDeliveryId(result.data.id);
      setRecipientName("");
      setRecipientPhone("");
      setQuantities({});
      setError("");
      await onSuccess();
    },
    onError: (cause) => setError(errorText(cause, text("Could not create delivery draft.", "የርክክብ ረቂቅ መፍጠር አልተቻለም።"))),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }

  const availableFor = (line: BillingLine) => {
    const alreadyAllocated = order.deliveries
      .filter((delivery) => delivery.status !== "CANCELLED")
      .flatMap((delivery) => delivery.lines)
      .filter((entry) => entry.orderLineId === line.id)
      .reduce((total, entry) => total + Number(entry.quantity), 0);
    return Math.max(0, Number(line.producedGoodQuantity) - alreadyAllocated);
  };

  return (
    <div className="billing-delivery-form-wrap">
      {order.deliveries.filter((delivery) => delivery.status === "DRAFT").map((delivery) => (
        <div className="billing-draft-row" key={delivery.id}>
          <span>{text("Open draft", "ክፍት ረቂቅ")}: {delivery.recipientName}</span>
          <div className="billing-form-actions">
            <button className="secondary-button" type="button" onClick={() => setActiveDeliveryId(delivery.id)}>
              {text("Add signature", "ፊርማ ጨምር")}
            </button>
            <button className="secondary-button" type="button" onClick={() => {
              const reason = window.prompt(text("Reason to cancel this delivery draft", "የርክክብ ረቂቁን ለመሰረዝ ምክንያት"))?.trim();
              if (reason) cancelMutation.mutate({ id: delivery.id, reason });
            }} disabled={cancelMutation.isPending}>
              {text("Cancel draft", "ረቂቅ ሰርዝ")}
            </button>
          </div>
        </div>
      ))}
      {order.deliveries.filter((delivery) => delivery.status === "DELIVERED").map((delivery) => (
        <div className="billing-draft-row" key={delivery.id}>
          <span>{text("Delivered", "ተላልፏል")}: {delivery.recipientName}</span>
          <button className="secondary-button" type="button" onClick={() => onPrint(delivery.id)}>
            <Printer size={15} /> {text("Print note", "ማስታወሻ አትም")}
          </button>
        </div>
      ))}
      {order.lines.some((line) => availableFor(line) > 0) && (
        <form className="billing-delivery-form" onSubmit={submit}>
          <label>
            {text("Recipient name", "የተቀባይ ስም")}
            <input required maxLength={160} value={recipientName} onChange={(event) => setRecipientName(event.target.value)} />
          </label>
          <label>
            {text("Recipient phone (optional)", "የተቀባይ ስልክ (አማራጭ)")}
            <input maxLength={32} value={recipientPhone} onChange={(event) => setRecipientPhone(event.target.value)} />
          </label>
          <div className="billing-delivery-line-list">
            {order.lines.filter((line) => availableFor(line) > 0).map((line) => (
              <label className="billing-delivery-line" key={line.id}>
                <span>{line.description}<small>{text("Available", "የሚገኝ")}: {availableFor(line)} {line.unit}</small></span>
                <input
                  aria-label={`${text("Delivery quantity", "የርክክብ መጠን")} ${line.description}`}
                  max={availableFor(line)}
                  min="0"
                  step="0.001"
                  type="number"
                  value={quantities[line.id] ?? ""}
                  onChange={(event) => setQuantities((current) => ({ ...current, [line.id]: event.target.value }))}
                />
              </label>
            ))}
          </div>
          <button className="primary-button" type="submit" disabled={mutation.isPending || !Object.values(quantities).some((value) => Number(value) > 0)}>
            {text("Create partial delivery", "ከፊል ርክክብ ፍጠር")}
          </button>
          {error && <span className="form-error" role="alert">{error}</span>}
        </form>
      )}
      {activeDeliveryId && (
        <DeliverySignOff
          deliveryId={activeDeliveryId}
          language={language}
          onComplete={async () => {
            setActiveDeliveryId(null);
            await onSuccess();
          }}
          onPrint={onPrint}
        />
      )}
    </div>
  );
}

function SignaturePad({
  language,
  onSave,
}: {
  language: Language;
  onSave: (dataUrl: string) => void;
}) {
  const text = useBillingText(language);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hasInk, setHasInk] = useState(false);
  const [error, setError] = useState("");

  function pointerDown(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    canvas.setPointerCapture(event.pointerId);
    const rect = canvas.getBoundingClientRect();
    context.beginPath();
    context.moveTo(
      ((event.clientX - rect.left) / rect.width) * canvas.width,
      ((event.clientY - rect.top) / rect.height) * canvas.height,
    );
  }
  function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
    if (event.buttons !== 1) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const rect = canvas.getBoundingClientRect();
    context.lineWidth = 3;
    context.lineCap = "round";
    context.strokeStyle = "#182331";
    context.lineTo(
      ((event.clientX - rect.left) / rect.width) * canvas.width,
      ((event.clientY - rect.top) / rect.height) * canvas.height,
    );
    context.stroke();
    setHasInk(true);
  }
  function clear() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  }
  function save() {
    const canvas = canvasRef.current;
    if (!canvas || !hasInk) return;
    setError("");
    try {
      onSave(canvas.toDataURL("image/png"));
    } catch {
      setError(text("Unable to read signature image.", "የፊርማ ምስሉን ማንበብ አልተቻለም።"));
    }
  }

  return (
    <div className="billing-signature">
      <label>{text("Recipient signature", "የተቀባይ ፊርማ")}</label>
      <canvas
        ref={canvasRef}
        width={640}
        height={200}
        aria-label={text("Draw the recipient signature", "የተቀባዩን ፊርማ ይሳሉ")}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
      />
      <div className="billing-form-actions">
        <button className="secondary-button" type="button" onClick={clear}><RotateCcw size={15} /> {text("Clear", "አጽዳ")}</button>
        <button className="primary-button" type="button" onClick={save} disabled={!hasInk}>{text("Save signature", "ፊርማ አስቀምጥ")}</button>
      </div>
      {error && <span className="form-error" role="alert">{error}</span>}
    </div>
  );
}

function DeliverySignOff({
  deliveryId,
  language,
  onComplete,
  onPrint,
}: {
  deliveryId: string;
  language: Language;
  onComplete: () => Promise<void>;
  onPrint: (id: string) => void;
}) {
  const text = useBillingText(language);
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const detailQuery = useQuery({
    queryKey: ["billing", "delivery", deliveryId],
    queryFn: () => apiClient.request<{ data: DeliveryDetails }>(`/billing/deliveries/${encodeURIComponent(deliveryId)}`),
  });
  const signatureMutation = useMutation({
    mutationFn: (data: string) => apiClient.request(`/billing/deliveries/${encodeURIComponent(deliveryId)}/signature`, {
      method: "PUT",
      body: JSON.stringify({ data }),
    }),
    onSuccess: async () => {
      setError("");
      await queryClient.invalidateQueries({ queryKey: ["billing", "delivery", deliveryId] });
    },
    onError: (cause) => setError(errorText(cause, text("Could not save signature.", "ፊርማውን ማስቀመጥ አልተቻለም።"))),
  });
  const completeMutation = useMutation({
    mutationFn: () => apiClient.request(`/billing/deliveries/${encodeURIComponent(deliveryId)}/complete`, { method: "POST" }),
    onSuccess: onComplete,
    onError: (cause) => setError(errorText(cause, text("Could not complete delivery.", "ርክክቡን ማጠናቀቅ አልተቻለም።"))),
  });
  const signedNoteMutation = useMutation({
    mutationFn: (file: File) => uploadBinaryFile(`/billing/deliveries/${encodeURIComponent(deliveryId)}/signed-note`, file),
    onSuccess: async () => {
      setError("");
      await queryClient.invalidateQueries({ queryKey: ["billing", "delivery", deliveryId] });
      await queryClient.invalidateQueries({ queryKey: ["billing"] });
    },
    onError: (cause) => setError(errorText(cause, text("Could not upload signed note.", "የተፈረመውን ማስታወሻ መጫን አልተቻለም።"))),
  });
  const detail = detailQuery.data?.data;
  if (detailQuery.isPending) return <p role="status">{text("Loading delivery note…", "የርክክብ ማስታወሻ በመጫን ላይ…")}</p>;
  if (detailQuery.error || !detail) return <p role="alert">{errorText(detailQuery.error, text("Could not load delivery note.", "የርክክብ ማስታወሻን መጫን አልተቻለም።"))}</p>;
  return (
    <div className="billing-signoff">
      <strong>{text("Delivery for", "የርክክብ ትዕዛዝ")}: {detail.orderNumber} · {detail.recipientName}{detail.recipientPhone ? ` (${detail.recipientPhone})` : ""}</strong>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
        <label>
          {text("Signed paper note photo (optional)", "የተፈረመ ወረቀት ፎቶ (አማራጭ)")}
          <input
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) signedNoteMutation.mutate(file);
            }}
          />
        </label>
        {detail.signedNoteUrl && (
          <button
            className="secondary-button"
            type="button"
            onClick={() => void openProtectedFile(detail.signedNoteUrl!, detail.signedNoteOriginalName ?? undefined)}
          >
            {text("View signed note", "የተፈረመውን ማስታወሻ ይመልከቱ")}
          </button>
        )}
      </div>
      {detail.signatureDataUrl ? (
        <>
          <img className="billing-signature-preview" src={detail.signatureDataUrl} alt={text("Recipient signature", "የተቀባይ ፊርማ")} />
          <button className="secondary-button" type="button" onClick={() => onPrint(deliveryId)}><Printer size={15} /> {text("Print bilingual note", "ሁለት ቋንቋ ማስታወሻ አትም")}</button>
          <button className="primary-button" type="button" onClick={() => completeMutation.mutate()} disabled={completeMutation.isPending}>
            <Check size={15} /> {text("Complete delivery", "ርክክቡን አጠናቅቅ")}
          </button>
        </>
      ) : (
        <SignaturePad language={language} onSave={(data) => signatureMutation.mutate(data)} />
      )}
      {error && <span className="form-error" role="alert">{error}</span>}
    </div>
  );
}

function DeliveryPrint({
  deliveryId,
  language,
  onClose,
}: {
  deliveryId: string;
  language: Language;
  onClose: () => void;
}) {
  const text = useBillingText(language);
  const { user } = useSession();
  const query = useQuery({
    queryKey: ["billing", "delivery", deliveryId],
    queryFn: () => apiClient.request<{ data: DeliveryDetails }>(`/billing/deliveries/${encodeURIComponent(deliveryId)}`),
  });
  const delivery = query.data?.data;
  return (
    <section className="delivery-print-preview">
      <div className="delivery-print-actions">
        <button className="secondary-button" type="button" onClick={onClose}>{text("Close", "ዝጋ")}</button>
        <button className="primary-button" type="button" disabled={!delivery} onClick={() => window.print()}><Printer size={15} /> {text("Print / Save PDF", "አትም / PDF አስቀምጥ")}</button>
      </div>
      {query.isPending ? <p>{text("Loading…", "በመጫን ላይ…")}</p> : query.error || !delivery ? (
        <p role="alert">{errorText(query.error, text("Could not load delivery note.", "የርክክብ ማስታወሻን መጫን አልተቻለም።"))}</p>
      ) : (
        <article className="delivery-print-paper">
          <header>
            <img src="/taza-mark.png" alt="Taza" />
            <div>
              <h2>TAZA PRINTING &amp; ADVERTISING</h2>
              <h3>DELIVERY NOTE / የርክክብ ማስታወሻ</h3>
            </div>
          </header>
          <dl>
            <div><dt>Order number / የትዕዛዝ ቁጥር</dt><dd>{delivery.orderNumber}</dd></div>
            <div><dt>Client / ደንበኛ</dt><dd>{delivery.clientName}</dd></div>
            <div><dt>Received by / ተቀባይ</dt><dd>{delivery.recipientName}{delivery.recipientPhone ? ` · ${delivery.recipientPhone}` : ""}</dd></div>
            <div><dt>Date / ቀን</dt><dd>{formatDateForUser(delivery.deliveredAt ?? delivery.signedAt ?? new Date(), language, user?.preferences.calendarMode ?? "GREGORIAN")}</dd></div>
          </dl>
          <table>
            <thead><tr><th>Item / ዕቃ</th><th>Quantity / ብዛት</th><th>Unit / መለኪያ</th></tr></thead>
            <tbody>{delivery.lines.map((line, index) => <tr key={`${line.description}-${index}`}><td>{line.description}</td><td>{line.quantity}</td><td>{line.unit}</td></tr>)}</tbody>
          </table>
          {delivery.notes && <p>Notes / ማስታወሻ: {delivery.notes}</p>}
          <div className="delivery-print-signature">
            <div><span>Recipient signature / የተቀባይ ፊርማ</span>{delivery.signatureDataUrl && <img src={delivery.signatureDataUrl} alt="" />}</div>
            <div><span>Taza representative / የታዛ ተወካይ</span></div>
          </div>
        </article>
      )}
    </section>
  );
}

function PaymentVoucherPrint({
  payment,
  language,
  onClose,
}: {
  payment: InvoicePayment & {
    invoiceNumber: string;
    orderNumber: string;
    clientName: string;
    chequeStatus: string;
  };
  language: Language;
  onClose: () => void;
}) {
  const text = useBillingText(language);
  const { user } = useSession();
  return (
    <section className="delivery-print-preview">
      <div className="delivery-print-actions">
        <button className="secondary-button" type="button" onClick={onClose}>{text("Close", "ዝጋ")}</button>
        <button className="primary-button" type="button" onClick={() => window.print()}>
          <Printer size={15} /> {text("Print / Save PDF", "አትም / PDF አስቀምጥ")}
        </button>
      </div>
      <article className="delivery-print-paper">
        <header>
          <img src="/taza-mark.png" alt="Taza" />
          <div>
            <h2>TAZA PRINTING &amp; ADVERTISING</h2>
            <h3>PAYMENT RECEIPT VOUCHER / የክፍያ ደረሰኝ ቫውቸር</h3>
          </div>
        </header>
        <dl>
          <div><dt>Order / ትዕዛዝ</dt><dd>{payment.orderNumber}</dd></div>
          <div><dt>Invoice / ደረሰኝ</dt><dd>{payment.invoiceNumber}</dd></div>
          <div><dt>Client / ደንበኛ</dt><dd>{payment.clientName}</dd></div>
          <div><dt>Method / የክፍያ ዘዴ</dt><dd>{payment.method.replace(/_/g, " ")}</dd></div>
          <div><dt>Amount / መጠን</dt><dd>{money(payment.amount)}</dd></div>
          <div><dt>Fiscal receipt # / የፊስካል ቁጥር</dt><dd>{payment.fiscalReceiptNumber ?? "—"}</dd></div>
          <div><dt>VAT / ተ.እ.ታ</dt><dd>{payment.vatAmount ? money(payment.vatAmount) : "—"}</dd></div>
          <div><dt>Withholding / ቅድመ ግብር</dt><dd>{payment.withholdingAmount ? money(payment.withholdingAmount) : "—"}</dd></div>
          <div><dt>Reference / ማጣቀሻ</dt><dd>{payment.cheque ? `${payment.cheque.chequeNumber} (${payment.cheque.bankName})` : (payment.reference ?? "—")}</dd></div>
          <div><dt>Received by / ተቀባይ</dt><dd>{payment.receivedByName ?? "—"}</dd></div>
          <div><dt>Date / ቀን</dt><dd>{formatDateForUser(payment.receivedAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</dd></div>
        </dl>
      </article>
    </section>
  );
}
