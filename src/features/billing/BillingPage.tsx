import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, FilePlus2, Printer, RotateCcw, Send, ShieldCheck } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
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

type BillingOverview = {
  orders: BillingOrder[];
  invoices: Invoice[];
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
  const [activeTab, setActiveTab] = useState<"invoices" | "deliveries" | "credit" | "cancelled">("invoices");
  const [printDeliveryId, setPrintDeliveryId] = useState<string | null>(null);
  const [printPayment, setPrintPayment] = useState<(InvoicePayment & {
    invoiceNumber: string;
    orderNumber: string;
    clientName: string;
    chequeStatus: string;
  }) | null>(null);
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

  const openInvoices = overview.invoices.filter((invoice) => Number(invoice.balanceDue) > 0);
  const paymentHistory = overview.invoices
    .flatMap((invoice) => invoice.payments.map((payment) => ({
      ...payment,
      invoiceNumber: invoice.invoiceNumber,
      orderNumber: invoice.orderNumber,
      clientName: invoice.clientName,
      chequeStatus: payment.cheque?.events[payment.cheque.events.length - 1]?.type ?? "RECORDED",
    })))
    .sort((left, right) => right.receivedAt.localeCompare(left.receivedAt))
    .slice(0, 50);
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
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{translate(language, "operations")}</p>
          <h2>{text("Billing and delivery", "ክፍያ እና ርክክብ")}</h2>
          <p>{text("Issue invoices, record collections, manage cheque status, and capture signed deliveries.", "ደረሰኞችን ያዘጋጁ፣ ክፍያዎችን ይመዝግቡ፣ ቼኮችን ያስተዳድሩ እና ፊርማ ያለው ርክክብ ይመዝግቡ።")}</p>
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

      <div className="order-section-tabs" role="tablist" aria-label={text("Billing sections", "የክፍያ ክፍሎች")}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "invoices"}
          className={`order-section-tab${activeTab === "invoices" ? " active" : ""}`}
          onClick={() => setActiveTab("invoices")}
        >
          {text("Invoices & payments", "ደረሰኞች እና ክፍያዎች")} ({openInvoices.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "deliveries"}
          className={`order-section-tab${activeTab === "deliveries" ? " active" : ""}`}
          onClick={() => setActiveTab("deliveries")}
        >
          {text("Deliveries", "ርክክቦች")} ({overview.orders.filter((o) => o.status === "PRODUCTION_COMPLETED" || o.status === "READY_FOR_DELIVERY").length})
        </button>
        {canAuthorizeCredit && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "credit"}
            className={`order-section-tab${activeTab === "credit" ? " active" : ""}`}
            onClick={() => setActiveTab("credit")}
          >
            {text("Credit approvals", "የብድር ፈቃድ")}
          </button>
        )}
        {overview.cancelledOrders && overview.cancelledOrders.length > 0 && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cancelled"}
            className={`order-section-tab${activeTab === "cancelled" ? " active" : ""}`}
            onClick={() => setActiveTab("cancelled")}
          >
            {text("Cancelled settlements", "የተሰረዙ ትዕዛዞች")} ({overview.cancelledOrders.length})
          </button>
        )}
      </div>

      {activeTab === "invoices" && (
        <>
          {canManage && (ordersForDeposit.length > 0 || ordersForFinal.length > 0) && (
            <section className="content-card billing-section">
              <div className="card-heading">
                <FilePlus2 size={18} />
                <h3>{text("Issue invoices", "ደረሰኞችን ያዘጋጁ")}</h3>
              </div>
              <div className="billing-order-list">
                {ordersForDeposit.map((order) => (
                  <IssueInvoiceForm key={`${order.id}-deposit`} order={order} kind="DEPOSIT" language={language} onSuccess={invalidate} />
                ))}
                {ordersForFinal.map((order) => (
                  <IssueInvoiceForm key={`${order.id}-final`} order={order} kind="FINAL" language={language} onSuccess={invalidate} />
                ))}
              </div>
            </section>
          )}

          <section className="content-card billing-section">
            <div className="card-heading">
              <ShieldCheck size={18} />
              <h3>{text("Receivables", "የሚቀበሉ ክፍያዎች")}</h3>
            </div>
            {openInvoices.length === 0 ? (
              <p className="billing-empty">{text("No outstanding invoices.", "ያልተከፈሉ ደረሰኞች የሉም።")}</p>
            ) : (
              <div className="billing-invoice-list">
                {openInvoices.map((invoice) => (
                  <InvoiceCard key={invoice.id} invoice={invoice} canManage={canManage} language={language} onSuccess={invalidate} />
                ))}
              </div>
            )}
          </section>

          <section className="content-card billing-section">
            <div className="card-heading">
              <RotateCcw size={18} />
              <h3>{text("Recent payment and cheque history", "የቅርብ የክፍያ እና ቼክ ታሪክ")}</h3>
            </div>
            {paymentHistory.length === 0 ? (
              <p className="billing-empty">{text("No payments have been recorded.", "እስካሁን ክፍያ አልተመዘገበም።")}</p>
            ) : paymentHistory.map((payment) => (
              <div className="billing-payment-row" key={payment.id}>
                <div>
                  <strong>{money(payment.amount)} · {payment.method.replace(/_/g, " ")}</strong>
                  <span>{payment.orderNumber} · {payment.clientName} · {payment.invoiceNumber}</span>
                  <small>
                    {payment.cheque
                      ? `${text("Cheque", "ቼክ")} ${payment.cheque.chequeNumber} · ${payment.chequeStatus.replace(/_/g, " ")}`
                      : payment.reference ?? text("No reference", "ማጣቀሻ የለም")}
                    {payment.fiscalReceiptNumber ? ` · ${text("Receipt #", "የደረሰኝ ቁጥር")} ${payment.fiscalReceiptNumber}` : ""}
                    {payment.vatAmount ? ` · ${text("VAT", "ተ.እ.ታ")} ${money(payment.vatAmount)}` : ""}
                    {payment.withholdingAmount ? ` · ${text("WHT", "ቅድመ ግብር")} ${money(payment.withholdingAmount)}` : ""}
                  </small>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span>{payment.receivedAt.slice(0, 10)}</span>
                  {payment.receiptUrl && (
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => void openProtectedFile(payment.receiptUrl!, payment.receiptOriginalName ?? undefined)}
                    >
                      {text("View receipt", "ደረሰኝ ይመልከቱ")}
                    </button>
                  )}
                  <button className="secondary-button" type="button" onClick={() => setPrintPayment(payment)}>
                    <Printer size={14} /> {text("Print voucher", "ቫውቸር አትም")}
                  </button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}

      {activeTab === "credit" && canAuthorizeCredit && (
        <section className="content-card billing-section">
          <div className="card-heading">
            <ShieldCheck size={18} />
            <h3>{text("Order credit authorization", "የትዕዛዝ ብድር ፈቃድ")}</h3>
          </div>
          <div className="billing-order-list">
            {overview.orders
              .filter((order) => order.status !== "CANCELLED" && order.status !== "DELIVERED_AND_CLOSED")
              .map((order) => (
                <CreditAuthorizationForm key={order.id} order={order} language={language} onSuccess={invalidate} />
              ))}
          </div>
        </section>
      )}

      {activeTab === "deliveries" && (
        <>
          <section className="content-card billing-section">
            <div className="card-heading">
              <Send size={18} />
              <h3>{text("Dispatch and signed delivery", "ማድረስ እና የተፈረመ ርክክብ")}</h3>
            </div>
            <div className="billing-order-list">
              {overview.orders
                .filter((order) => order.status === "PRODUCTION_COMPLETED" || order.status === "READY_FOR_DELIVERY")
                .map((order) => (
                  <DeliveryOrderCard
                    key={order.id}
                    order={order}
                    invoices={overview.invoices.filter((invoice) => invoice.orderId === order.id)}
                    canManage={canManage}
                    canCloseEarly={canManage && isManager}
                    language={language}
                    onSuccess={invalidate}
                    onPrint={setPrintDeliveryId}
                  />
                ))}
            </div>
          </section>

          <section className="content-card billing-section">
            <div className="card-heading">
              <Printer size={18} />
              <h3>{text("Recent signed deliveries", "የቅርብ የተፈረሙ ርክክቦች")}</h3>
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
            <RotateCcw size={18} />
            <h3>{text("Cancelled order settlements", "የተሰረዙ ትዕዛዞች ክፍያ ውሳኔ")}</h3>
          </div>
          <div className="billing-order-list">
            {overview.cancelledOrders.map((order) => (
              order.settlement ? (
                <div className="billing-payment-row" key={order.id}>
                  <div>
                    <strong>{order.orderNumber} · {order.clientName} · {money(order.settlement.amount)} ({order.settlement.decision})</strong>
                    <span>{order.settlement.reason}</span>
                    <small>{order.settlement.decidedBy} · {order.settlement.decidedAt.slice(0, 10)}{order.settlement.reference ? ` · ${order.settlement.reference}` : ""}</small>
                  </div>
                  <span>{text("Recorded", "ተመዝግቧል")}</span>
                </div>
              ) : canManage ? (
                <CancellationSettlementForm key={order.id} order={order} language={language} onSuccess={invalidate} />
              ) : (
                <div className="billing-draft-row" key={order.id}>
                  <span>{order.orderNumber} · {order.clientName} · {text("Settled payments", "የተከፈለ መጠን")}: {money(order.settledAmount)}</span>
                  <small>{text("Pending settlement decision", "ውሳኔ በመጠባበቅ ላይ")}</small>
                </div>
              )
            ))}
          </div>
        </section>
      )}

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
  const [amount, setAmount] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState("");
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
    mutation.mutate();
  }

  return (
    <form className="billing-order-form" onSubmit={submit}>
      <div className="billing-order-summary">
        <strong>{order.orderNumber}</strong>
        <span>{order.client.name}</span>
        <small>{kind === "DEPOSIT" ? text("Deposit invoice", "ቅድመ ክፍያ ደረሰኝ") : text("Final invoice", "የመጨረሻ ደረሰኝ")}</small>
      </div>
      {kind === "DEPOSIT" && (
        <label>
          {text("Deposit amount", "የቅድመ ክፍያ መጠን")}
          <input required min="0.01" max={order.totalAmount} step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} />
        </label>
      )}
      <label>
        {text("Due date (optional)", "የክፍያ ቀን (አማራጭ)")}
        <input type="date" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
      </label>
      <button className="primary-button" type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? text("Issuing…", "በማዘጋጀት ላይ…") : text("Issue invoice", "ደረሰኝ ያዘጋጁ")}
      </button>
      {error && <span className="form-error" role="alert">{error}</span>}
    </form>
  );
}

function InvoiceCard({
  invoice,
  canManage,
  language,
  onSuccess,
}: {
  invoice: Invoice;
  canManage: boolean;
  language: Language;
  onSuccess: () => Promise<void>;
}) {
  const text = useBillingText(language);
  const latestEvent = (payment: InvoicePayment) => {
    const events = payment.cheque?.events ?? [];
    return events[events.length - 1]?.type ?? "RECEIVED";
  };
  return (
    <article className="billing-invoice-card">
      <div className="billing-invoice-heading">
        <div>
          <strong>{invoice.invoiceNumber}</strong>
          <span>{invoice.orderNumber} · {invoice.clientName}</span>
        </div>
        <div className="billing-invoice-totals">
          <strong>{money(invoice.balanceDue)}</strong>
          <small>{text("due", "የሚከፈል")} · {invoice.agingDays} {text("days", "ቀናት")}</small>
        </div>
      </div>
      <div className="billing-payment-list">
        {invoice.payments.map((payment) => (
          <div className="billing-payment-row" key={payment.id}>
            <div>
              <strong>{money(payment.amount)} · {payment.method.replace("_", " ")}</strong>
              <span>{payment.receivedAt.slice(0, 10)}{payment.reference ? ` · ${payment.reference}` : ""}</span>
              {payment.cheque && (
                <small>
                  {text("Cheque", "ቼክ")} {payment.cheque.chequeNumber} · {payment.cheque.bankName} · {latestEvent(payment).replace("_", " ")}
                </small>
              )}
            </div>
            {canManage && payment.cheque && !["CLEARED", "BOUNCED"].includes(latestEvent(payment)) && (
              <ChequeActions cheque={payment.cheque} language={language} onSuccess={onSuccess} />
            )}
          </div>
        ))}
      </div>
      {canManage && Number(invoice.availableToCollect) > 0 && (
        <PaymentForm invoice={invoice} language={language} onSuccess={onSuccess} />
      )}
    </article>
  );
}

function PaymentForm({
  invoice,
  language,
  onSuccess,
}: {
  invoice: Invoice;
  language: Language;
  onSuccess: () => Promise<void>;
}) {
  const text = useBillingText(language);
  const [method, setMethod] = useState<InvoicePayment["method"]>("CASH");
  const [amount, setAmount] = useState(invoice.availableToCollect);
  const [chequeNumber, setChequeNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [reference, setReference] = useState("");
  const [fiscalReceiptNumber, setFiscalReceiptNumber] = useState("");
  const [vatAmount, setVatAmount] = useState("");
  const [withholdingAmount, setWithholdingAmount] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setAmount(invoice.availableToCollect);
  }, [invoice.availableToCollect]);
  const mutation = useMutation({
    mutationFn: async () => {
      const created = await apiClient.request<{ data: { id: string } }>(`/billing/invoices/${encodeURIComponent(invoice.id)}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount,
          method,
          reference: reference.trim() || undefined,
          fiscalReceiptNumber: fiscalReceiptNumber.trim() || undefined,
          vatAmount: vatAmount.trim() || undefined,
          withholdingAmount: withholdingAmount.trim() || undefined,
          ...(method === "CHEQUE" ? { cheque: { chequeNumber, bankName } } : {}),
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
      setReference("");
      setFiscalReceiptNumber("");
      setVatAmount("");
      setWithholdingAmount("");
      setReceiptFile(null);
      await onSuccess();
    },
    onError: (cause) => setError(errorText(cause, text("Could not record payment.", "ክፍያውን መመዝገብ አልተቻለም።"))),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }
  return (
    <form className="billing-payment-form" onSubmit={submit}>
      <label>
        {text("Amount", "መጠን")}
        <input required min="0.01" max={invoice.availableToCollect} step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} />
      </label>
      <label>
        {text("Method", "ዘዴ")}
        <select value={method} onChange={(event) => setMethod(event.target.value as InvoicePayment["method"])}>
          <option value="CASH">{text("Cash", "ጥሬ ገንዘብ")}</option>
          <option value="BANK_TRANSFER">{text("Bank transfer", "የባንክ ማስተላለፍ")}</option>
          <option value="CHEQUE">{text("Cheque", "ቼክ")}</option>
        </select>
      </label>
      {method === "CHEQUE" ? (
        <>
          <label>{text("Cheque number", "የቼክ ቁጥር")}<input required maxLength={80} value={chequeNumber} onChange={(event) => setChequeNumber(event.target.value)} /></label>
          <label>{text("Bank", "ባንክ")}<input required maxLength={120} value={bankName} onChange={(event) => setBankName(event.target.value)} /></label>
        </>
      ) : (
        <label>{text("Reference", "ማጣቀሻ")}<input maxLength={120} value={reference} onChange={(event) => setReference(event.target.value)} /></label>
      )}
      <label>{text("Fiscal receipt #", "የፊስካል ደረሰኝ ቁጥር")}<input maxLength={80} value={fiscalReceiptNumber} onChange={(event) => setFiscalReceiptNumber(event.target.value)} /></label>
      <label>{text("VAT (ETB)", "ተ.እ.ታ (ETB)")}<input min="0" step="0.01" type="number" value={vatAmount} onChange={(event) => setVatAmount(event.target.value)} /></label>
      <label>{text("Withholding (ETB)", "ቅድመ ግብር (ETB)")}<input min="0" step="0.01" type="number" value={withholdingAmount} onChange={(event) => setWithholdingAmount(event.target.value)} /></label>
      <label>{text("Receipt photo / scan (optional)", "የደረሰኝ ፎቶ (አማራጭ)")}<input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => setReceiptFile(event.target.files?.[0] ?? null)} /></label>
      <button className="secondary-button" type="submit" disabled={mutation.isPending}>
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
  const mutation = useMutation({
    mutationFn: (event: { type: "DEPOSITED" | "CLEARED" | "BOUNCED"; notes?: string }) => apiClient.request(`/billing/cheques/${encodeURIComponent(cheque.id)}/events`, {
      method: "POST",
      body: JSON.stringify(event),
    }),
    onSuccess: async () => {
      setError("");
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
          <button className="secondary-button" type="button" onClick={() => {
            if (!window.confirm(text("Record this cheque as bounced?", "ይህን ቼክ እንደተመለሰ ይመዝግቡ?"))) return;
            const reason = window.prompt(text("Reason for bounce", "የቼኩ መመለስ ምክንያት"))?.trim();
            if (!reason) {
              setError(text("A reason is required to reverse a bounced cheque.", "የተመለሰ ቼክን ለመመለስ ምክንያት ያስፈልጋል።"));
              return;
            }
            mutation.mutate({ type: "BOUNCED", notes: reason });
          }} disabled={mutation.isPending}>
            {text("Bounce", "ተመልሷል")}
          </button>
        </>
      )}
      {error && <span className="form-error" role="alert">{error}</span>}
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
      <label>{text("Amount to authorize", "የሚፈቀድ መጠን")}<input required min="0.01" max={Math.max(0, Number(order.totalAmount) - activeCredit)} step="0.01" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
      <label>{text("Reason", "ምክንያት")}<input required maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      <button className="secondary-button" type="submit" disabled={mutation.isPending}>
        {text("Authorize", "ፍቀድ")}
      </button>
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
