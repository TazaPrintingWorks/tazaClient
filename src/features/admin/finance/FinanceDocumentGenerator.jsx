import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  IconFileInvoice,
  IconFileText,
  IconRefresh,
  IconSearch,
  IconSend,
} from "@tabler/icons-react";
import axiosInstance from "@/api/axiosInstance";
import { useToast } from "@/hooks/useToast";
import { getApiErrorMessage } from "@/utils/phoneInput";
import PaginationBar from "@/component/pagination/pagination";
import Tooltip from "@/component/tooltip/Tooltip";
import PageHeader from "@/component/pageHeader/PageHeader";
import Loader from "@/component/Loader/Loader";
import "@/features/admin/dashboard/Dashboard.css";

const money = (v) =>
  `ETB ${Number(v || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const statusChipClass = (status = "") => {
  const s = String(status).toUpperCase();
  if (s === "PAID" || s === "DELIVERED" || s === "COMPLETED") return "op-chip--ok";
  if (s === "PARTIAL" || s === "CREDIT") return "op-chip--warn";
  if (s === "UNPAID" || s === "PAYMENT_DUE") return "op-chip--danger";
  return "";
};

export default function FinanceDocumentGenerator({ mode = "invoice", embedded = false }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const isProforma = mode === "proforma";
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyJobId, setBusyJobId] = useState("");
  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(8);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axiosInstance.get("workflow/jobs", {
        params: { limit: 250 },
      });
      setJobs(Array.isArray(data?.items) ? data.items : Array.isArray(data?.jobs) ? data.jobs : []);
    } catch (error) {
      showToast("error", getApiErrorMessage(error, "Could not load job orders for document generation."));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    axiosInstance
      .get("workflow/jobs", { params: { limit: 250 } })
      .then(({ data }) => {
        if (!active) return;
        setJobs(Array.isArray(data?.items) ? data.items : Array.isArray(data?.jobs) ? data.jobs : []);
      })
      .catch((error) => {
        if (!active) return;
        showToast("error", getApiErrorMessage(error, "Could not load job orders for document generation."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      const pay = String(job.payment_status || "UNPAID").toUpperCase();
      if (paymentFilter !== "all" && pay !== paymentFilter) return false;
      if (!q) return true;
      return [
        job.job_number,
        job.customer_name,
        job.job_type_label,
        job.job_description,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [jobs, search, paymentFilter]);

  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, pageCount);
  const skip = (safePage - 1) * limit;
  const paged = filtered.slice(skip, skip + limit);

  const handleGenerate = async (job) => {
    setBusyJobId(job.id);
    try {
      const { data } = await axiosInstance.post(`workflow/jobs/${job.id}/ensure-invoice`, {
        document_type: isProforma ? "proforma" : "invoice",
      });
      const pricingId = data?.pricing_id || data?.id;
      showToast(
        "success",
        `${isProforma ? "Proforma" : "Invoice"} ${data?.price_record_number || ""} prepared for ${job.job_number}.`,
      );
      if (pricingId) {
        navigate(`/finance/documents/${pricingId}?type=${isProforma ? "proforma" : "invoice"}`);
      }
    } catch (error) {
      showToast("error", getApiErrorMessage(error, `Could not generate ${isProforma ? "proforma" : "invoice"}.`));
    } finally {
      setBusyJobId("");
    }
  };

  return (
    <div className="mgr-dashboard page-loader-host" style={embedded ? { padding: 0 } : undefined}>
      {!embedded && (
        <PageHeader
          title={isProforma ? "Generate Proforma" : "Generate Invoice"}
          subtitle={
            isProforma
              ? "Select any job order to generate, preview, export, or print a customer proforma."
              : "Generate and send official invoices for unpaid, partial, or active customer job orders."
          }
          breadcrumbs={[
            { label: "Home", href: "/dashboard" },
            { label: "Finance", href: "/payment-pricing" },
            isProforma ? "Generate Proforma" : "Generate Invoice",
          ]}
          actions={
            <Tooltip content="Reload job orders list" position="left">
              <button type="button" className="dashboard-shortcut-btn" onClick={loadJobs} disabled={loading}>
                <IconRefresh size={15} />
                <span>Refresh</span>
              </button>
            </Tooltip>
          }
        />
      )}

      <section className="mgr-panel">
        <div className="mgr-panel-head" style={{ gap: 12, flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", flex: 1 }}>
            <div style={{ position: "relative", minWidth: 220, flex: "1 1 240px", maxWidth: 360 }}>
              <IconSearch size={15} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#71717a" }} />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Job ID, customer, description..."
                style={{ width: "100%", paddingLeft: 32, height: 34, borderRadius: 8, border: "1px solid #d4d4d8", fontSize: 12.5 }}
              />
            </div>
            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setPage(1);
              }}
              style={{ height: 34, borderRadius: 8, border: "1px solid #d4d4d8", padding: "0 10px", fontSize: 12.5 }}
            >
              <option value="all">All Payment Statuses</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIAL">Partial</option>
              <option value="CREDIT">Credit</option>
              <option value="PAID">Paid</option>
            </select>
          </div>
          <span style={{ fontSize: 12, color: "#71717a" }}>{total} job order(s)</span>
        </div>

        {loading ? (
          <Loader />
        ) : paged.length === 0 ? (
          <p className="mgr-empty">No matching job orders found.</p>
        ) : (
          <div className="op-table-scroll">
            <table className="op-table">
              <thead>
                <tr>
                  <th>Job ID / No</th>
                  <th>Job Description / Type</th>
                  <th>Customer</th>
                  <th>Qty</th>
                  <th>Payment Status</th>
                  <th>Total</th>
                  <th>Remaining</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((job) => {
                  const totalAmt = Number(job.payment_total || 0);
                  const paidAmt = Number(job.payment_received || 0);
                  const remAmt = Math.max(totalAmt - paidAmt, 0);
                  const isBusy = busyJobId === job.id;
                  return (
                    <tr key={job.id}>
                      <td><strong>{job.job_number}</strong></td>
                      <td>{job.job_description || job.job_type_label || job.job_type}</td>
                      <td>{job.customer_name || "—"}</td>
                      <td>{job.quantity} {job.unit || ""}</td>
                      <td>
                        <span className={`op-chip ${statusChipClass(job.payment_status)}`}>
                          {job.payment_status || "UNPAID"}
                        </span>
                      </td>
                      <td>{money(totalAmt)}</td>
                      <td>{money(remAmt)}</td>
                      <td>
                        <Tooltip
                          content={
                            isProforma
                              ? "Create or open printable Proforma for this job"
                              : "Generate invoice document and send to client for payment"
                          }
                          position="left"
                        >
                          <button
                            type="button"
                            className="op-action-btn op-action-btn--primary"
                            disabled={isBusy}
                            onClick={() => handleGenerate(job)}
                          >
                            {isProforma ? <IconFileText size={14} /> : job.payment_status === "PAID" ? <IconFileInvoice size={14} /> : <IconSend size={14} />}
                            <span>
                              {isBusy
                                ? "Preparing..."
                                : isProforma
                                  ? "Generate Proforma"
                                  : "Generate & Send Invoice"}
                            </span>
                          </button>
                        </Tooltip>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          total={total}
          limit={limit}
          skip={skip}
          onPageChange={(nextSkip) => setPage(Math.floor(Number(nextSkip || 0) / limit) + 1)}
          onLimitChange={(_nextSkip, nextLimit) => {
            setLimit(Number(nextLimit || 10));
            setPage(1);
          }}
        />
      </section>
    </div>
  );
}
