/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IconChevronLeft, IconChevronRight, IconEye, IconFileInvoice, IconHome, IconSearch, IconTrash } from "@tabler/icons-react";
import Loader from "../../../component/Loader/Loader";
import Tooltip from "../../../component/tooltip/Tooltip";
import ConfirmDangerModal from "../../../component/confirmDangerModal/ConfirmDangerModal";
import pricingPaymentService from "../../../services/pricingPaymentService";
import { useToast } from "../../../hooks/useToast";
import { getApiErrorMessage } from "../../../utils/phoneInput";
import {
  dateText,
  getPricingCustomer,
  getPricingJobDisplay,
  getVatType,
  money,
  statusText,
} from "./financeUtils";
import { formatCompactNumber } from "../../../utils/formatCompactNumber";
import "./Finance.css";

export default function PricingList({ embedded = false }) {
  const { showToast } = useToast();
  const [pricing, setPricing] = useState([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({
    totalPriced: 0,
    paid: 0,
    partial: 0,
    unpaid: 0,
    remainingBalance: 0,
  });
  const [filters, setFilters] = useState({
    search: "",
    job: "",
    customer: "",
    status: "",
    vat: "",
    dateFrom: "",
    dateTo: "",
    expectedDate: "",
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    pricingPaymentService
      .getPricingRaw({
        page,
        limit: pageSize,
        search: filters.search,
        job: filters.job,
        customer: filters.customer,
        payment_status: filters.status,
        vat: filters.vat,
        date_from: filters.dateFrom,
        date_to: filters.dateTo,
        expected_date: filters.expectedDate,
      })
      .then((response) => {
        if (cancelled) return;
        setPricing(response?.items || response?.data || []);
        setTotal(Number(response?.total || 0));
        setSummary({
          totalPriced: Number(response?.summary?.totalPriced || 0),
          paid: Number(response?.summary?.paid || 0),
          partial: Number(response?.summary?.partial || 0),
          unpaid: Number(response?.summary?.unpaid || 0),
          remainingBalance: Number(response?.summary?.remainingBalance || 0),
        });
      })
      .catch((error) => {
        if (cancelled) return;
        console.error(error);
        showToast("error", "Could not load pricing records.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    page,
    pageSize,
    filters.search,
    filters.job,
    filters.customer,
    filters.status,
    filters.vat,
    filters.dateFrom,
    filters.dateTo,
    filters.expectedDate,
    reloadKey,
    showToast,
  ]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      await pricingPaymentService.deletePricingRecord(deleteTarget.id);
      showToast("success", "Pricing record deleted.");
      setDeleteTarget(null);
      setReloadKey((k) => k + 1);
    } catch (error) {
      const msg = getApiErrorMessage(error, "Could not delete pricing record.");
      setDeleteError(msg);
      showToast("error", msg);
    } finally {
      setDeleteLoading(false);
    }
  };

  const resetFilters = () => {
    setFilters({
      search: "",
      job: "",
      customer: "",
      status: "",
      vat: "",
      dateFrom: "",
      dateTo: "",
      expectedDate: "",
    });
    setPage(1);
  };

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pages);
  const paginated = pricing;

  return (
    <main className="finance-shell">
      {!embedded && <header className="finance-page-head">
        <div>
          <h1>Pricing List</h1>
          <nav className="finance-breadcrumb finance-machine-breadcrumb">
            <IconHome size={14} />
            <span>Home</span>
            <IconChevronRight size={13} />
            <strong className="is-current">Pricing List</strong>
          </nav>
        </div>
      </header>}

      <section className={embedded ? "finance-card-grid finance-tab-content" : "finance-card-grid"}>
        <article
          className={`finance-stat-card finance-stat-card--clickable${!filters.status ? " finance-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            setFilters((prev) => ({ ...prev, status: "" }));
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, status: "" }));
              setPage(1);
            }
          }}
        >
          <div className="finance-stat-copy">
            <small>Total Priced Jobs</small>
            <strong>{formatCompactNumber(summary.totalPriced)}</strong>
            <p>All saved pricing snapshots</p>
          </div>
        </article>
        <article
          className={`finance-stat-card finance-stat-card--clickable${filters.status === "PAID" ? " finance-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            setFilters((prev) => ({ ...prev, status: "PAID" }));
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, status: "PAID" }));
              setPage(1);
            }
          }}
        >
          <div className="finance-stat-copy">
            <small>Paid Jobs</small>
            <strong>{formatCompactNumber(summary.paid)}</strong>
            <p>Fully collected pricing records</p>
          </div>
        </article>
        <article
          className={`finance-stat-card finance-stat-card--clickable${filters.status === "PARTIAL" ? " finance-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            setFilters((prev) => ({ ...prev, status: "PARTIAL" }));
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, status: "PARTIAL" }));
              setPage(1);
            }
          }}
        >
          <div className="finance-stat-copy">
            <small>Partial Jobs</small>
            <strong>{formatCompactNumber(summary.partial)}</strong>
            <p>Collected but still remaining</p>
          </div>
        </article>
        <article
          className={`finance-stat-card finance-stat-card--clickable${filters.status === "UNPAID" ? " finance-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            setFilters((prev) => ({ ...prev, status: "UNPAID" }));
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, status: "UNPAID" }));
              setPage(1);
            }
          }}
        >
          <div className="finance-stat-copy">
            <small>Unpaid Jobs</small>
            <strong>{formatCompactNumber(summary.unpaid)}</strong>
            <p>No payment received yet</p>
          </div>
        </article>
        <article
          className={`finance-stat-card finance-stat-card--clickable${filters.status === "PARTIAL" ? " finance-stat-card--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => {
            setFilters((prev) => ({ ...prev, status: "PARTIAL" }));
            setPage(1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFilters((prev) => ({ ...prev, status: "PARTIAL" }));
              setPage(1);
            }
          }}
        >
          <div className="finance-stat-copy">
            <small>Remaining Balance</small>
            <strong>{money(summary.remainingBalance)}</strong>
            <p>Open balance to collect</p>
          </div>
        </article>
      </section>

      <section className="finance-table-panel finance-machine-panel">
        <div className="finance-filter-card finance-machine-filter-card">
          <div className="finance-machine-filter-grid pricing-filter-grid">
            <div className="finance-machine-search-wrap pricing-search-field">
              <IconSearch size={16} className="finance-machine-search-icon" />
              <input className="finance-machine-search" placeholder="Search job, customer, account..." value={filters.search} onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }} />
            </div>
            <label className="finance-machine-field">
              <span>Job Type / Name</span>
              <input
                value={filters.job}
                onChange={(e) => {
                  setFilters({ ...filters, job: e.target.value });
                  setPage(1);
                }}
              />
            </label>
            <label className="finance-machine-field">
              <span>Customer</span>
              <input
                value={filters.customer}
                onChange={(e) => {
                  setFilters({ ...filters, customer: e.target.value });
                  setPage(1);
                }}
              />
            </label>
            <label className="finance-machine-field">
              <span>Payment status</span>
              <select
                value={filters.status}
                onChange={(e) => {
                  setFilters({ ...filters, status: e.target.value });
                  setPage(1);
                }}
              >
                <option value="">All Status</option>
                <option value="PAID">Paid</option>
                <option value="PARTIAL">Partial</option>
                <option value="UNPAID">Unpaid</option>
                <option value="CREDIT">Credit</option>
              </select>
            </label>
            <label className="finance-machine-field">
              <span>VAT type</span>
              <select
                value={filters.vat}
                onChange={(e) => {
                  setFilters({ ...filters, vat: e.target.value });
                  setPage(1);
                }}
              >
                <option value="">All VAT</option>
                <option value="VAT">VAT</option>
                <option value="Non-VAT">Non-VAT</option>
              </select>
            </label>
            <label className="finance-machine-field">
              <span>Date range from</span>
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => {
                  setFilters({ ...filters, dateFrom: e.target.value });
                  setPage(1);
                }}
              />
            </label>
            <label className="finance-machine-field">
              <span>Date range to</span>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => {
                  setFilters({ ...filters, dateTo: e.target.value });
                  setPage(1);
                }}
              />
            </label>
            <label className="finance-machine-field">
              <span>Expected payment date</span>
              <input
                type="date"
                value={filters.expectedDate}
                onChange={(e) => {
                  setFilters({ ...filters, expectedDate: e.target.value });
                  setPage(1);
                }}
              />
            </label>
            <div className="finance-machine-filter-actions">
              <button type="button" className="finance-machine-reset-btn" onClick={resetFilters}>Clear / Reset</button>
            </div>
          </div>
        </div>

        <div className="finance-table-scroll">
          <table className="finance-machine-table finance-table finance-pricing-table">
            <thead>
              <tr>
                <th>Job Type / Name</th>
                <th>Customer</th>
                <th>Unit Price</th>
                <th>Quantity</th>
                <th>VAT Type</th>
                <th>Grand Total</th>
                <th>Paid</th>
                <th>Remaining</th>
                <th>Status</th>
                <th>Method</th>
                <th>Account</th>
                <th>Expected Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginated.map((record) => (
                <tr key={record.id}>
                  <td className="finance-link-cell">
                    {getPricingJobDisplay(record)}
                  </td>
                  <td>{getPricingCustomer(record)}</td>
                  <td>{money(record.unit_price)}</td>
                  <td>{formatCompactNumber(record.quantity)}</td>
                  <td>{getVatType(record)}</td>
                  <td>{money(record.total_amount)}</td>
                  <td>{money(record.paid_amount)}</td>
                  <td>{money(record.remaining_amount)}</td>
                  <td>
                    <span
                      className={`finance-status ${String(record.payment_status).toLowerCase()}`}
                    >
                      {statusText(record.payment_status)}
                    </span>
                  </td>
                  <td>
                    {record.payment_method
                      ? String(record.payment_method).toLowerCase() === "transfer"
                        ? "Bank Transfer"
                        : String(record.payment_method).charAt(0).toUpperCase() +
                          String(record.payment_method).slice(1).toLowerCase()
                      : "-"}
                  </td>
                  <td>
                    {record.payment_account_name
                      ? `${record.payment_account_name}${record.account_number ? ` (${record.account_number})` : ""}`
                      : record.account_number ||
                        record.payment_reference ||
                        "-"}
                  </td>
                  <td>{dateText(record.expected_payment_date)}</td>
                  <td>
                    <div className="finance-icon-actions">
                      <Tooltip content="View Pricing Details" position="top">
                        <Link
                          className="finance-icon-btn machine-match"
                          to={`/finance/pricing/${record.id}`}
                          aria-label="View Pricing Details"
                        >
                          <IconEye size={16} />
                        </Link>
                      </Tooltip>
                      <Tooltip content="Invoice / Proforma" position="top">
                        <Link
                          className="finance-icon-btn machine-match"
                          to={`/finance/documents/${record.id}`}
                          aria-label="Invoice / Proforma"
                        >
                          <IconFileInvoice size={16} />
                        </Link>
                      </Tooltip>
                      <Tooltip content="Delete Pricing Record" position="top">
                        <button
                          type="button"
                          className="finance-icon-btn machine-match finance-icon-btn--danger"
                          aria-label="Delete Pricing Record"
                          onClick={() => {
                            setDeleteError("");
                            setDeleteTarget({
                              id: record.id,
                              label: `${record.price_record_number || getPricingJobDisplay(record)} — ${getPricingCustomer(record)}`,
                            });
                          }}
                        >
                          <IconTrash size={15} />
                        </button>
                      </Tooltip>
                    </div>
                  </td>
                </tr>
              ))}
              {paginated.length === 0 && (
                <tr>
                  <td colSpan="13" className="finance-empty">
                    No pricing records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="finance-machine-pagination">
          <span className="finance-machine-pagination-info">
            Showing {total ? (safePage - 1) * pageSize + 1 : 0} to {Math.min(safePage * pageSize, total)} of {total} entries
          </span>
          <div className="finance-machine-pagination-controls">
            <button type="button" className="finance-machine-page-btn" onClick={() => setPage((prev) => Math.max(1, prev - 1))} disabled={safePage <= 1} aria-label="Previous page"><IconChevronLeft size={15} /></button>
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => <button key={p} type="button" className={`finance-machine-page-btn ${p === safePage ? "active" : ""}`} onClick={() => setPage(p)}>{p}</button>)}
            <button type="button" className="finance-machine-page-btn" onClick={() => setPage((prev) => Math.min(pages, prev + 1))} disabled={safePage >= pages} aria-label="Next page"><IconChevronRight size={15} /></button>
          </div>
          <select className="finance-machine-page-size" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
            <option value={5}>5 / page</option><option value={10}>10 / page</option><option value={25}>25 / page</option><option value={50}>50 / page</option>
          </select>
        </div>
        {loading && <Loader />}
      </section>
      <ConfirmDangerModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Pricing Record"
        targetLabel={deleteTarget?.label || ""}
        warningText="This permanently removes the pricing snapshot. Records with active payments cannot be deleted until payments are removed."
        requireAcknowledge
        acknowledgeText="I understand this permanently deletes this pricing record."
        loading={deleteLoading}
        errorMessage={deleteError}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError("");
        }}
      />
    </main>
  );
}
