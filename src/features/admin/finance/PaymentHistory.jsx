/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { IconEye } from "@tabler/icons-react";
import pricingPaymentService from "../../../services/pricingPaymentService";
import { useToast } from "../../../hooks/useToast";
import { dateText, money } from "./financeUtils";
import "./Finance.css";

const toText = (value) => String(value || "").toLowerCase();

export default function PaymentHistory() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [payments, setPayments] = useState([]);
  const [filters, setFilters] = useState({ customer: "", job: "", method: "", dateFrom: "", dateTo: "" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    pricingPaymentService.getAllPayments({ limit: 100 }).then(setPayments).catch((error) => {
      console.error(error);
      showToast("error", "Could not load payment history.");
    });
  }, [showToast]);

  const filtered = useMemo(() => payments.filter((payment) => {
    const customer = toText(payment.customer_name);
    const job = toText(payment.job_number);
    const method = toText(payment.payment_method);
    const date = String(payment.payment_date || "").slice(0, 10);
    return (!filters.customer || customer.includes(filters.customer.toLowerCase())) &&
      (!filters.job || job.includes(filters.job.toLowerCase())) &&
      (!filters.method || method === filters.method.toLowerCase()) &&
      (!filters.dateFrom || date >= filters.dateFrom) &&
      (!filters.dateTo || date <= filters.dateTo);
  }), [filters, payments]);

  const totals = useMemo(() => ({
    count: filtered.length,
    cash: filtered.filter((item) => toText(item.payment_method) === 'cash').length,
    bank: filtered.filter((item) => toText(item.payment_method).includes('bank') || ['cbe','boa','coop','telebirr'].includes(toText(item.payment_method))).length,
    collected: filtered.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    latest: filtered[0]?.payment_date || null,
  }), [filtered]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages);
  const paginated = useMemo(() => filtered.slice((safePage - 1) * pageSize, safePage * pageSize), [filtered, safePage, pageSize]);

  useEffect(() => { setPage((prev) => Math.min(prev, Math.max(1, Math.ceil(filtered.length / pageSize)))); }, [filtered.length, pageSize]);

  return (
    <main className="finance-shell">
      <header className="finance-page-head">
        <div>
          <h1>Payment History</h1>
          <div className="finance-breadcrumb"><span>Home</span><b>›</b><strong>Finance</strong><b>›</b><strong>Payment History</strong></div>
        </div>
      </header>

      <section className="finance-card-grid">
        <article
          className={`finance-stat-card finance-stat-card--clickable${!filters.method ? " finance-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            setFilters((prev) => ({ ...prev, method: "" }));
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, method: "" }));
              setPage(1);
            }
          }}
        >
          <div className="finance-stat-copy"><small>Total Payments</small><strong>{totals.count}</strong><p>Recorded payment entries</p></div>
        </article>
        <article
          className={`finance-stat-card finance-stat-card--clickable${filters.method === "cash" ? " finance-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            setFilters((prev) => ({ ...prev, method: "cash" }));
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, method: "cash" }));
              setPage(1);
            }
          }}
        >
          <div className="finance-stat-copy"><small>Cash Payments</small><strong>{totals.cash}</strong><p>Collected with cash method</p></div>
        </article>
        <article
          className={`finance-stat-card finance-stat-card--clickable${filters.method === "bank_transfer" ? " finance-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            setFilters((prev) => ({ ...prev, method: "bank_transfer" }));
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, method: "bank_transfer" }));
              setPage(1);
            }
          }}
        >
          <div className="finance-stat-copy"><small>Bank Payments</small><strong>{totals.bank}</strong><p>Collected through bank accounts</p></div>
        </article>
        <article
          className="finance-stat-card finance-stat-card--clickable"
          role="button"
          tabIndex={0}
          onClick={() => navigate("/reports/finance")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/reports/finance");
            }
          }}
        >
          <div className="finance-stat-copy"><small>Total Collected</small><strong>{money(totals.collected)}</strong><p>All payment history amount</p></div>
        </article>
        <article
          className="finance-stat-card finance-stat-card--clickable"
          role="button"
          tabIndex={0}
          onClick={() => navigate("/reports/finance")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/reports/finance");
            }
          }}
        >
          <div className="finance-stat-copy"><small>Latest Payment</small><strong>{dateText(totals.latest)}</strong><p>Most recent received payment</p></div>
        </article>
      </section>

      <section className="finance-table-panel">
        <div className="finance-filter-card">
          <div className="finance-filter-grid">
            <label className="finance-field"><span>Customer</span><input value={filters.customer} onChange={(e) => { setFilters({ ...filters, customer: e.target.value }); setPage(1); }} /></label>
            <label className="finance-field"><span>Job</span><input value={filters.job} onChange={(e) => { setFilters({ ...filters, job: e.target.value }); setPage(1); }} /></label>
            <label className="finance-field"><span>Payment method</span><select value={filters.method} onChange={(e) => { setFilters({ ...filters, method: e.target.value }); setPage(1); }}><option value="">All Method</option><option value="cash">cash</option><option value="cbe">cbe</option><option value="boa">boa</option><option value="coop">coop</option><option value="telebirr">telebirr</option><option value="bank_transfer">bank_transfer</option></select></label>
            <label className="finance-field"><span>Date from</span><input type="date" value={filters.dateFrom} onChange={(e) => { setFilters({ ...filters, dateFrom: e.target.value }); setPage(1); }} /></label>
            <label className="finance-field"><span>Date to</span><input type="date" value={filters.dateTo} onChange={(e) => { setFilters({ ...filters, dateTo: e.target.value }); setPage(1); }} /></label>
          </div>
        </div>

        <div className="finance-table-scroll">
          <table className="finance-table">
            <thead>
              <tr>
                <th>Payment Date</th>
                <th>Job Number</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Account</th>
                <th>Reference</th>
                <th>Received By</th>
                <th>Note</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((payment) => (
                <tr key={payment.id}>
                  <td>{dateText(payment.payment_date)}</td>
                  <td className="finance-link-cell">{payment.job_number || '-'}</td>
                  <td>{payment.customer_name || '-'}</td>
                  <td>{money(payment.amount)}</td>
                  <td>{payment.payment_method}</td>
                  <td>{payment.account_number || payment.payment_account_name || '-'}</td>
                  <td>{payment.reference_number || '-'}</td>
                  <td>{payment.received_by || '-'}</td>
                  <td>{payment.note || '-'}</td>
                  <td><button className="finance-icon-btn" type="button" title="View"><IconEye size={16} /></button></td>
                </tr>
              ))}
              {paginated.length === 0 && <tr><td colSpan="10" className="finance-empty">No payment history found.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="finance-pagination-row">
          <p>Showing {filtered.length ? (safePage - 1) * pageSize + 1 : 0} to {Math.min(safePage * pageSize, filtered.length)} of {filtered.length} entries</p>
          <div className="finance-pager">
            <button onClick={() => setPage((prev) => Math.max(1, prev - 1))} disabled={safePage <= 1}>‹</button>
            <strong>{safePage}</strong>
            <button onClick={() => setPage((prev) => Math.min(pages, prev + 1))} disabled={safePage >= pages}>›</button>
          </div>
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
            <option value={5}>5 / page</option>
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>
      </section>
    </main>
  );
}
