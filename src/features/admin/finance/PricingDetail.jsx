import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  IconArrowLeft,
  IconCalendarEvent,
  IconFileInvoice,
  IconReceipt,
  IconUser,
} from "@tabler/icons-react";
import pricingPaymentService from "../../../services/pricingPaymentService";
import { useToast } from "../../../hooks/useToast";
import Loader from "../../../component/Loader/Loader";
import useInitialPageLoader from "../../../hooks/useInitialPageLoader";
import {
  dateText,
  getPricingCustomer,
  getPricingJobDisplay,
  getVatType,
  money,
  statusText,
} from "./financeUtils";
import "./Finance.css";

export default function PricingDetail() {
  const { showToast } = useToast();
  const { pricingId } = useParams();
  const [pricing, setPricing] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("snapshot");
  const pagePreloading = useInitialPageLoader();

  useEffect(() => {
    let mounted = true;
    Promise.resolve()
      .then(() => {
        if (mounted) setLoading(true);
        return Promise.all([
          pricingPaymentService.getPricingById(pricingId),
          pricingPaymentService.getPaymentsByPricing(pricingId).catch(() => []),
        ]);
      })
      .then(([record, paymentRows]) => {
        if (!mounted) return;
        setPricing(record);
        setPayments(paymentRows);
      })
      .catch((error) => {
        console.error(error);
        if (mounted) showToast("error", "Could not load pricing detail.");
      })
      .finally(() => mounted && setLoading(false));

    return () => {
      mounted = false;
    };
  }, [pricingId, showToast]);

  const statusClass = String(pricing?.payment_status || "").toLowerCase();

  return (
    <main className="finance-shell finance-detail-page page-loader-host">
      {(pagePreloading || loading) && <Loader />}

      <header className="finance-page-head finance-detail-head">
        <div>
          <h1>Pricing Detail</h1>
          <div className="finance-breadcrumb">
            <span>Home</span>
            <b>›</b>
            <span>Finance</span>
            <b>›</b>
            <strong>Pricing Detail</strong>
          </div>
        </div>
        <div className="finance-actions">
          <Link className="finance-btn-secondary" to="/payment-pricing?tab=pricing-payment">
            <IconArrowLeft size={16} />
            Back to Payment &amp; Pricing
          </Link>
          {pricing && (
            <Link className="finance-btn" to={`/finance/documents/${pricing.id}`}>
              <IconFileInvoice size={16} />
              Invoice / Proforma
            </Link>
          )}
        </div>
      </header>

      {pricing && (
        <>
          <section className="finance-detail-hero">
            <div className="finance-detail-hero-main">
              <div className="finance-detail-icon"><IconReceipt size={22} /></div>
              <div>
                <span className="finance-detail-eyebrow">PRICING RECORD</span>
                <h2>{getPricingJobDisplay(pricing)}</h2>
                <p>{pricing.price_record_number || pricing.id}</p>
              </div>
            </div>
            <div className={`finance-status finance-detail-status ${statusClass}`}>
              {statusText(pricing.payment_status)}
            </div>
          </section>

          <section className="finance-detail-grid finance-detail-grid-modern">
            <article className="finance-detail-card finance-detail-card-modern">
              <div className="finance-detail-card-title">
                <IconUser size={17} />
                <h3>Job &amp; Customer</h3>
              </div>
              <div className="finance-detail-kv-list">
                <div><span>Job Type / Name</span><strong>{getPricingJobDisplay(pricing)}</strong></div>
                <div><span>Customer</span><strong>{getPricingCustomer(pricing)}</strong></div>
                <div><span>Document</span><strong>{pricing.document_type || "Invoice"}</strong></div>
                <div><span>Job Number</span><strong>{pricing.job_number || pricing.job_order_number || "-"}</strong></div>
              </div>
            </article>

            <article className="finance-detail-card finance-detail-card-modern">
              <div className="finance-detail-card-title">
                <IconReceipt size={17} />
                <h3>Pricing</h3>
              </div>
              <div className="finance-detail-kv-list">
                <div><span>Quantity</span><strong>{pricing.quantity}</strong></div>
                <div><span>Unit Price</span><strong>{money(pricing.unit_price)}</strong></div>
                <div><span>Subtotal</span><strong>{money(pricing.subtotal)}</strong></div>
                <div><span>VAT</span><strong>{getVatType(pricing)}</strong></div>
                <div><span>VAT Amount</span><strong>{money(pricing.vat_amount)}</strong></div>
              </div>
            </article>

            <article className="finance-detail-card finance-detail-card-modern finance-detail-payment-card">
              <div className="finance-detail-card-title">
                <IconCalendarEvent size={17} />
                <h3>Payment</h3>
              </div>
              <div className="finance-detail-kv-list">
                <div><span>Grand Total</span><strong>{money(pricing.total_amount)}</strong></div>
                <div><span>Paid Amount</span><strong className="finance-detail-paid">{money(pricing.paid_amount)}</strong></div>
                <div><span>Remaining</span><strong className="finance-detail-remaining">{money(pricing.remaining_amount)}</strong></div>
                <div><span>Expected Date</span><strong>{dateText(pricing.expected_payment_date)}</strong></div>
                <div><span>Account</span><strong>{pricing.account_number || pricing.payment_account_name || "-"}</strong></div>
              </div>
            </article>
          </section>

          <div className="finance-tabs finance-detail-tabs">
            {[ ["snapshot", "Pricing Snapshot"], ["payments", "Payment History"], ["status", "Status History"], ["audit", "Audit Log"] ].map(([key, label]) => (
              <button key={key} type="button" className={`finance-tab ${tab === key ? "active" : ""}`} onClick={() => setTab(key)}>{label}</button>
            ))}
          </div>

          {tab === "snapshot" && (
            <section className="finance-table-panel finance-detail-panel">
              <div className="finance-detail-panel-head"><div><h3>Pricing Snapshot</h3><p>Complete pricing and payment information for this record.</p></div></div>
              <div className="finance-table-scroll">
                <table className="finance-table finance-detail-table"><tbody>
                  <tr><th>Description</th><td>{pricing.description_display || pricing.description || getPricingJobDisplay(pricing) || "-"}</td></tr>
                  <tr><th>Item</th><td>{pricing.item_display || pricing.item_name || getPricingJobDisplay(pricing) || "-"}</td></tr>
                  <tr><th>Payment Method</th><td>{pricing.payment_method || "-"}</td></tr>
                  <tr><th>Bank</th><td>{pricing.bank_name || "-"}</td></tr>
                  <tr><th>Account Number</th><td>{pricing.account_number || "-"}</td></tr>
                  <tr><th>Created By</th><td>{pricing.created_by_name || pricing.created_by_email || pricing.created_by || "-"}</td></tr>
                  <tr><th>Created At</th><td>{dateText(pricing.created_at)}</td></tr>
                  <tr><th>Updated At</th><td>{dateText(pricing.updated_at)}</td></tr>
                </tbody></table>
              </div>
            </section>
          )}

          {tab === "payments" && (
            <section className="finance-table-panel finance-detail-panel">
              <div className="finance-detail-panel-head"><div><h3>Payment History</h3><p>Payments registered against this pricing record.</p></div></div>
              <div className="finance-table-scroll">
                <table className="finance-table finance-detail-table">
                  <thead><tr><th>Date</th><th>Amount</th><th>Method</th><th>Account</th><th>Reference</th><th>Received By</th><th>Note</th></tr></thead>
                  <tbody>
                    {payments.map((payment) => (<tr key={payment.id}><td>{dateText(payment.payment_date)}</td><td>{money(payment.amount)}</td><td>{payment.payment_method || "-"}</td><td>{payment.account_number || payment.payment_account_name || "-"}</td><td>{payment.reference_number || "-"}</td><td>{payment.received_by || "-"}</td><td>{payment.note || "-"}</td></tr>))}
                    {!payments.length && <tr><td colSpan="7" className="finance-empty">No payments registered yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === "status" && <section className="finance-detail-info-card"><h3>Status History</h3><p>Current payment status: <strong>{statusText(pricing.payment_status)}</strong></p></section>}
          {tab === "audit" && <section className="finance-detail-info-card"><h3>Audit Log</h3><p>Audit history for this pricing record is available through Settings → Audit Logs.</p></section>}
        </>
      )}
    </main>
  );
}
