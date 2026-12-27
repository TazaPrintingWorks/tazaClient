import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import useAuth from "@/hooks/useAuth";
import LockedModal from "../../../component/lockedModal/LockedModal";
import {
  IconHome,
  IconChevronRight,
  IconClipboardList,
  IconClockHour4,
  IconPlayerPlay,
  IconCircleCheck,
  IconAlertTriangle,
  IconSearch,
  IconEdit,
  IconX,
} from "@tabler/icons-react";
import {
  formatCurrency,
  getDisplayStatus,
  getDisplayJobType,
  normalizeStatusClass,
} from "../../../utils/jobUtils";
import {
  fetchJobsAsync,
  selectJobsData,
  selectJobsLoading,
  updateJobItem,
} from "@/stateManagement/jobs/jobsSlice";
import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import { useToast } from "@/hooks/useToast";
import { getApiErrorMessage } from "@/utils/phoneInput";
import Tooltip from "@/component/tooltip/Tooltip";
import { SkeletonTable } from "@/component/skeleton/Skeleton";
import EmptyState from "@/component/emptyState/EmptyState";
import MachineStatCard from "../machines/table/machineStatCard/MachineStatCard";
import PaginationBar from "@/component/pagination/pagination";
import JobDetailModal from "./jobDetailViewer/JobDetailViewer";
import CreateJobOrderModal from "./addNewJob/AddNewJob";
import Loader from "@/component/Loader/Loader";
import DeleteOrderedJobs from "./deleteJob/DeleteOrderedJobs";
import "./JobOrder.css";

const ALL_JOB_STATUSES = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "IN_DESIGN", label: "In design" },
  { value: "IN_PRODUCTION", label: "In Production" },
  { value: "COMPLETED", label: "Completed" },
  { value: "DELIVERED", label: "Deliverable" },
  { value: "CANCELLED", label: "Cancelled" },
];

const JOB_TABLE_TABS = [
  { value: "All", label: "All" },
  ...ALL_JOB_STATUSES,
];

const ALL_PAYMENT_STATUSES = [
  { value: "PAID", label: "Paid (Full Payment)" },
  { value: "PARTIAL", label: "Partial (Deposit)" },
  { value: "UNPAID", label: "Unpaid" },
  { value: "CREDIT", label: "Credit" },
];

function derivePaymentStatus(priceRecord) {
  if (!priceRecord) return "UNPAID";
  const total = Number(priceRecord.total_amount ?? 0);
  const paid = Number(priceRecord.paid_amount ?? 0);
  if (total > 0 && paid >= total) return "PAID";
  if (paid > 0) return "PARTIAL";
  if (String(priceRecord.payment_status || "").toUpperCase() === "CREDIT") return "CREDIT";
  return String(priceRecord.payment_status || "UNPAID").toUpperCase();
}

function getPaymentTooltip(priceRecord) {
  if (!priceRecord) return "No payment record";
  const parts = [];
  if (priceRecord.payment_method) {
    parts.push(
      `Method: ${
        String(priceRecord.payment_method).toLowerCase() === "transfer"
          ? "Bank Transfer"
          : priceRecord.payment_method
      }`,
    );
  }
  if (priceRecord.payment_account_name) {
    parts.push(
      `Account: ${priceRecord.payment_account_name}${
        priceRecord.account_number ? ` (${priceRecord.account_number})` : ""
      }`,
    );
  } else if (priceRecord.payment_reference || priceRecord.receiver_name) {
    parts.push(
      `${
        String(priceRecord.payment_method || "").toLowerCase() === "transfer"
          ? "Account"
          : "Receiver"
      }: ${priceRecord.payment_reference || priceRecord.receiver_name}`,
    );
  }
  return parts.length ? parts.join(" · ") : "Payment status";
}

export default function Jobs() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const { role } = useAuth();
  const isAssistant = String(role || "").toLowerCase() === "assistant";

  const {
    data: jobs = [],
    total = 0,
    limit = 10,
    skip = 0,
    meta = {},
  } = useSelector(selectJobsData);
  const isJobsLoading = useSelector(selectJobsLoading);

  const paramStatus = String(searchParams.get("status") || "").toUpperCase();
  const activeJobStatus = ALL_JOB_STATUSES.some((s) => s.value === paramStatus)
    ? paramStatus
    : "All";

  const [queryState, setQueryState] = useState({
    search: "",
    skip: 0,
    pageSize: null,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [statusModalJob, setStatusModalJob] = useState(null);
  const [nextStatus, setNextStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [statusSaving, setStatusSaving] = useState(false);
  const [highlightedJobId, setHighlightedJobId] = useState(null);

  const [paymentModalJob, setPaymentModalJob] = useState(null);
  const [paymentAccounts, setPaymentAccounts] = useState([]);
  const [paymentForm, setPaymentForm] = useState({
    payment_status: "UNPAID",
    paid_amount: "",
    payment_method: "",
    payment_account_id: "",
    manual_bank_account: "",
    payment_reference: "",
    expected_payment_date: "",
    note: "",
  });
  const [manualPaymentAcc, setManualPaymentAcc] = useState(false);
  const [paymentSaving, setPaymentSaving] = useState(false);

  const effectiveLimit = queryState.pageSize || limit;

  useEffect(() => {
    dispatch(
      fetchJobsAsync({
        search: queryState.search,
        job_status: activeJobStatus,
        limit: effectiveLimit,
        skip: queryState.skip,
      }),
    );
  }, [dispatch, queryState.search, queryState.skip, effectiveLimit, activeJobStatus]);

  const onPageChange = (newSkip) => {
    setQueryState((prev) => ({ ...prev, skip: newSkip }));
  };

  const onLimitChange = (nextSkip, newLimit) => {
    setQueryState((prev) => ({
      ...prev,
      pageSize: Number(newLimit),
      skip: nextSkip,
    }));
  };

  const handleStatusCardClick = (statusValue) => {
    if (statusValue && statusValue !== "All") {
      setSearchParams({ status: statusValue }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
    setQueryState((prev) => ({ ...prev, skip: 0 }));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setQueryState((prev) =>
        prev.search === searchTerm ? prev : { ...prev, search: searchTerm, skip: 0 },
      );
    }, 260);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const openStatusPopup = (job) => {
    setStatusModalJob(job);
    setNextStatus(job.job_status || "PENDING");
    setStatusNote("");
  };

  const openPaymentStatusPopup = (job) => {
    const pr = job?.price_record || {};
    const status = derivePaymentStatus(pr);
    setPaymentModalJob(job);
    setManualPaymentAcc(false);
    setPaymentForm({
      payment_status: status,
      paid_amount: status === "PARTIAL" ? String(pr.paid_amount ?? "") : status === "PAID" ? String(pr.total_amount ?? "") : "0",
      payment_method: pr.payment_method || "",
      payment_account_id: pr.payment_account_id || "",
      manual_bank_account: "",
      payment_reference: pr.payment_reference || pr.receiver_name || "",
      expected_payment_date: pr.expected_payment_date ? String(pr.expected_payment_date).slice(0, 10) : "",
      note: "",
    });
    if (!paymentAccounts.length) {
      axiosInstance
        .get("/pricing-payments/payment-accounts", { params: { active_only: true } })
        .then((r) => setPaymentAccounts(Array.isArray(r.data) ? r.data : r.data?.items || []))
        .catch(() => {});
    }
  };

  const handleSavePaymentStatus = async (e) => {
    e.preventDefault();
    if (!paymentModalJob) return;
    const totalAmount = Number(paymentModalJob?.price_record?.total_amount || 0);
    const nextPayStatus = String(paymentForm.payment_status || "").toUpperCase();
    const paidAmount =
      nextPayStatus === "PAID"
        ? totalAmount
        : nextPayStatus === "PARTIAL"
          ? Number(paymentForm.paid_amount || 0)
          : 0;

    if (nextPayStatus === "PARTIAL") {
      if (!Number.isFinite(paidAmount) || paidAmount <= 0 || paidAmount >= totalAmount) {
        showToast("error", "Partial payment requires Paid Amount > 0 and < Total Price.");
        return;
      }
      if (!paymentForm.expected_payment_date) {
        showToast("error", "Please specify Expected Payment Date for partial payment.");
        return;
      }
    }

    const hasPay = nextPayStatus === "PAID" || nextPayStatus === "PARTIAL";
    if (hasPay) {
      const m = String(paymentForm.payment_method || "").toLowerCase();
      if (!["cash", "transfer", "cheque"].includes(m)) {
        showToast("error", "Please select Payment Method (Cash, Bank Transfer, or Cheque).");
        return;
      }
      if (m === "cash" && !paymentForm.payment_reference.trim()) {
        showToast("error", "To Whom (Receiver Name) is required for Cash payment.");
        return;
      }
      if (m === "transfer" && !paymentForm.payment_account_id && !paymentForm.manual_bank_account.trim()) {
        showToast("error", "Select a Bank Account or enter bank details manually.");
        return;
      }
      if (m === "cheque") {
        if (!paymentForm.payment_reference.trim()) {
          showToast("error", "To Whom (Payee / Receiver Name) is required for Cheque.");
          return;
        }
        if (!paymentForm.payment_account_id && !paymentForm.manual_bank_account.trim()) {
          showToast("error", "Select or enter the bank account for Cheque payment.");
          return;
        }
      }
    }

    setPaymentSaving(true);
    try {
      const res = await axiosInstance.patch(
        `/jobs/update-job-order/${paymentModalJob.id}/payment-status`,
        {
          payment_status: nextPayStatus,
          paid_amount: paidAmount,
          payment_method: hasPay ? paymentForm.payment_method : null,
          payment_account_id:
            hasPay && ["transfer", "cheque"].includes(paymentForm.payment_method) && !manualPaymentAcc
              ? paymentForm.payment_account_id || null
              : null,
          manual_bank_account:
            hasPay && ["transfer", "cheque"].includes(paymentForm.payment_method)
              ? paymentForm.manual_bank_account.trim() || null
              : null,
          payment_reference: hasPay ? paymentForm.payment_reference.trim() || null : null,
          receiver_name:
            hasPay && ["cash", "cheque"].includes(paymentForm.payment_method)
              ? paymentForm.payment_reference.trim() || null
              : null,
          expected_payment_date: nextPayStatus === "PAID" ? null : paymentForm.expected_payment_date || null,
          note: paymentForm.note.trim() || undefined,
        },
      );
      if (res.data) {
        dispatch(updateJobItem(res.data));
      }
      setHighlightedJobId(paymentModalJob.id);
      setTimeout(() => setHighlightedJobId((curr) => (curr === paymentModalJob.id ? null : curr)), 2200);
      dispatch(
        fetchJobsAsync({
          search: queryState.search,
          job_status: activeJobStatus,
          limit: effectiveLimit,
          skip: queryState.skip,
        }),
      );
      showToast("success", `${paymentModalJob.job_number} payment status updated to ${nextPayStatus}.`);
      setPaymentModalJob(null);
    } catch (error) {
      showToast("error", getApiErrorMessage(error, "Failed to update payment status."));
    } finally {
      setPaymentSaving(false);
    }
  };

  const handleSaveJobStatus = async (e) => {
    e.preventDefault();
    if (!statusModalJob || !nextStatus) return;
    const prevJob = statusModalJob;
    setStatusSaving(true);
    try {
      const response = await axiosInstance.patch(
        ENDPOINTS.JOBS.UPDATE_STATUS(prevJob.id),
        {
          job_status: nextStatus,
          note: statusNote.trim() || undefined,
        },
      );
      if (response.data) {
        dispatch(updateJobItem(response.data));
      } else {
        dispatch(updateJobItem({ ...prevJob, job_status: nextStatus }));
      }
      setHighlightedJobId(prevJob.id);
      setTimeout(() => setHighlightedJobId((curr) => (curr === prevJob.id ? null : curr)), 2200);
      dispatch(
        fetchJobsAsync({
          search: queryState.search,
          job_status: activeJobStatus,
          limit: effectiveLimit,
          skip: queryState.skip,
        }),
      );
      showToast(
        "success",
        `${prevJob.job_number} status updated to ${getDisplayStatus(nextStatus)}.`,
      );
      setStatusModalJob(null);
    } catch (error) {
      dispatch(updateJobItem(prevJob));
      showToast("error", getApiErrorMessage(error, "Failed to update job status."));
    } finally {
      setStatusSaving(false);
    }
  };

  return (
    <div className="job-page">
      <div className="job-page-header">
        <div>
          <h1 className="job-page-title">Job Order</h1>
          <nav className="job-breadcrumb">
            <IconHome size={14} />
            <span className="job-breadcrumb-home" onClick={() => navigate("/dashboard")}>
              Home
            </span>
            <IconChevronRight size={13} />
            <span className="job-bc-current">Job Order</span>
          </nav>
        </div>
        <CreateJobOrderModal />
      </div>

      <div className="job-stats-row">
        <MachineStatCard
          icon={IconClipboardList}
          count={meta.TOTAL || 0}
          sublabel="Total Jobs"
          color="var(--brand-indigo)"
          active={activeJobStatus === "All"}
          onClick={() => handleStatusCardClick("All")}
        />
        <MachineStatCard
          icon={IconClockHour4}
          count={meta.PENDING || 0}
          sublabel="Pending Jobs"
          color="#f59e0b"
          active={activeJobStatus === "PENDING"}
          onClick={() => handleStatusCardClick("PENDING")}
        />
        <MachineStatCard
          icon={IconClockHour4}
          count={meta.APPROVED || 0}
          sublabel="Approved"
          color="var(--success)"
          active={activeJobStatus === "APPROVED"}
          onClick={() => handleStatusCardClick("APPROVED")}
        />
        <MachineStatCard
          icon={IconClockHour4}
          count={meta.IN_DESIGN || 0}
          sublabel="In design"
          color="#f59e0b"
          active={activeJobStatus === "IN_DESIGN"}
          onClick={() => handleStatusCardClick("IN_DESIGN")}
        />
        <MachineStatCard
          icon={IconPlayerPlay}
          count={meta.IN_PRODUCTION || 0}
          sublabel="In Production"
          color="#3b82f6"
          active={activeJobStatus === "IN_PRODUCTION"}
          onClick={() => handleStatusCardClick("IN_PRODUCTION")}
        />
        <MachineStatCard
          icon={IconCircleCheck}
          count={meta.COMPLETED || 0}
          sublabel="Completed"
          color="var(--success)"
          active={activeJobStatus === "COMPLETED"}
          onClick={() => handleStatusCardClick("COMPLETED")}
        />
        <MachineStatCard
          icon={IconCircleCheck}
          count={meta.DELIVERED || 0}
          sublabel="Deliverable"
          color="var(--success)"
          active={activeJobStatus === "DELIVERED"}
          onClick={() => handleStatusCardClick("DELIVERED")}
        />
        <MachineStatCard
          icon={IconAlertTriangle}
          count={meta.CANCELLED || 0}
          sublabel="Cancelled"
          color="var(--error)"
          active={activeJobStatus === "CANCELLED"}
          onClick={() => handleStatusCardClick("CANCELLED")}
        />
      </div>

      <div className="job-table-card">
        <div style={{ padding: "16px 20px 0" }}>
          <div className="job-search-wrap">
            <IconSearch size={16} className="job-search-icon" />
            <input
              className="job-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search job, customer, or machine"
              aria-label="Search jobs"
            />
          </div>
        </div>

        <nav
          className="job-tabs"
          style={{ margin: "16px 20px 0" }}
          aria-label="Job status filters"
        >
          {JOB_TABLE_TABS.map((option) => (
            <button
              disabled={isJobsLoading}
              style={{ cursor: isJobsLoading ? "not-allowed" : "pointer" }}
              type="button"
              key={option.value}
              className={activeJobStatus === option.value ? "active" : ""}
              onClick={() => handleStatusCardClick(option.value)}
            >
              {option.label}
            </button>
          ))}
        </nav>

        <div className="job-table-scroll" style={{ marginTop: 8 }}>
          {isJobsLoading && jobs.length === 0 ? (
            <div style={{ padding: "8px 16px 16px" }}>
              <SkeletonTable rows={6} columns={8} />
            </div>
          ) : (
            <>
              {isJobsLoading && <Loader />}
              <table className="job-table">
                <thead>
                  <tr>
                    <th>Job Id</th>
                    <th>Job Type</th>
                    <th>Customer</th>
                    <th>Status</th>
                    {!isAssistant && <th>Total</th>}
                    {!isAssistant && <th>Paid</th>}
                    {!isAssistant && <th>Remaining</th>}
                    <th>Payment Status</th>
                    <th>Machine</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((job) => {
                    const payStatus = derivePaymentStatus(job?.price_record);
                    return (
                      <tr
                        key={job.id || job.job_number}
                        className={highlightedJobId === job.id ? "ita-row-updated" : ""}
                      >
                        <td className="job-td-id">
                          <Tooltip content={`Job ID: ${job.job_number}`} position="top">
                            <button type="button" className="job-id-link">
                              {job.job_number}
                            </button>
                          </Tooltip>
                        </td>
                        <td className="job-td-type">
                          {getDisplayJobType(
                            job?.job_type_name || job?.job_type_display || job?.job_type,
                          )}
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {job?.customer?.full_name || "-"}
                        </td>
                        <td id="jobstatus">
                          <Tooltip content="Click to change job status" position="top">
                            <button
                              type="button"
                              onClick={() => openStatusPopup(job)}
                              className={`job-status job-status-btn ${normalizeStatusClass(job.job_status)}`}
                            >
                              <span>{getDisplayStatus(job.job_status)}</span>
                              <IconEdit size={12} />
                            </button>
                          </Tooltip>
                        </td>
                        {!isAssistant && (
                          <td>{formatCurrency(job?.price_record?.total_amount)}</td>
                        )}
                        {!isAssistant && (
                          <td className="job-td-muted">
                            {formatCurrency(job?.price_record?.paid_amount)}
                          </td>
                        )}
                        {!isAssistant && (
                          <td className="job-td-muted">
                            {formatCurrency(job?.price_record?.remaining_amount)}
                          </td>
                        )}
                        <td>
                          {isAssistant ? (
                            <Tooltip content={getPaymentTooltip(job?.price_record)} position="top">
                              <span
                                className={`job-payment-pill job-payment-pill--${payStatus.toLowerCase()}`}
                              >
                                {payStatus}
                              </span>
                            </Tooltip>
                          ) : (
                            <Tooltip
                              content={`Click to update payment status (${getPaymentTooltip(job?.price_record)})`}
                              position="top"
                            >
                              <button
                                type="button"
                                onClick={() => openPaymentStatusPopup(job)}
                                className={`job-payment-pill job-payment-pill--btn job-payment-pill--${payStatus.toLowerCase()}`}
                              >
                                <span>{payStatus}</span>
                                <IconEdit size={12} />
                              </button>
                            </Tooltip>
                          )}
                        </td>
                        <td>{job?.machine?.machine_name || "-"}</td>
                        <td>
                          <div className="job-action-cell">
                            <JobDetailModal job={job} />
                            <CreateJobOrderModal itemGonnaEdited={job} />
                            <DeleteOrderedJobs item={job} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {!isJobsLoading && jobs.length === 0 && (
                    <tr>
                      <td colSpan={isAssistant ? 7 : 10} style={{ padding: 20 }}>
                        <EmptyState
                          title="No job orders found"
                          description="No jobs match your current search or status filter."
                          actionLabel={activeJobStatus !== "All" || searchTerm ? "Reset Filters" : undefined}
                          onAction={() => {
                            setSearchTerm("");
                            setSearchParams({}, { replace: true });
                            setQueryState((prev) => ({ ...prev, search: "", skip: 0 }));
                          }}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </>
          )}
        </div>

        <PaginationBar
          onLimitChange={onLimitChange}
          onPageChange={onPageChange}
          total={total}
          limit={limit}
          skip={skip}
          loading={isJobsLoading}
        />
      </div>

      <LockedModal
        isOpen={Boolean(statusModalJob)}
        overlayClassName="idme-modal-overlay"
        containerClassName="job-status-popover-card"
        ariaLabelledBy="job-status-modal-title"
        autoFocus={false}
      >
        {statusModalJob && (
          <form onSubmit={handleSaveJobStatus}>
            <header className="idme-modal-header">
              <div>
                <h3 id="job-status-modal-title" className="idme-modal-title">
                  Update Job Status
                </h3>
                <p className="idme-modal-subtitle">
                  {statusModalJob.job_number} · {statusModalJob?.customer?.full_name || ""}
                </p>
              </div>
              <button
                type="button"
                className="idme-modal-close"
                onClick={() => setStatusModalJob(null)}
                disabled={statusSaving}
                aria-label="Close"
              >
                <IconX size={18} />
              </button>
            </header>

            <div className="idme-modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="job-status-option-grid">
                {ALL_JOB_STATUSES.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`job-status-option-btn ${nextStatus === opt.value ? "active" : ""}`}
                    onClick={() => setNextStatus(opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <label className="idme-modal-field">
                <span>Note (optional)</span>
                <input
                  className="idme-modal-input"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Reason or production update note..."
                />
              </label>

              <footer className="idme-modal-actions">
                <button
                  type="button"
                  className="idme-modal-btn-secondary"
                  onClick={() => setStatusModalJob(null)}
                  disabled={statusSaving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="idme-modal-btn-primary"
                  disabled={statusSaving || !nextStatus}
                >
                  {statusSaving ? "Saving..." : "Update Status"}
                </button>
              </footer>
            </div>
          </form>
        )}
      </LockedModal>

      <LockedModal
        isOpen={Boolean(paymentModalJob)}
        overlayClassName="idme-modal-overlay"
        containerClassName="job-status-popover-card job-payment-popover-card"
        ariaLabelledBy="job-payment-modal-title"
        autoFocus={false}
      >
        {paymentModalJob && (() => {
          const jobTotal = Number(paymentModalJob?.price_record?.total_amount || 0);
          const nextStatus = paymentForm.payment_status;
          const isPaidOrPartial = nextStatus === "PAID" || nextStatus === "PARTIAL";
          const nextPaid =
            nextStatus === "PAID"
              ? jobTotal
              : nextStatus === "PARTIAL"
                ? Math.max(0, Number(paymentForm.paid_amount || 0))
                : 0;
          const nextRemaining = Math.max(0, Math.round((jobTotal - nextPaid) * 100) / 100);
          const filteredAccs = paymentAccounts.filter((a) => {
            if (a.active === false) return false;
            const m = String(a.method || "").toLowerCase();
            const hasBank = Boolean(String(a.bank_name || "").trim() || String(a.account_number || "").trim());
            if (paymentForm.payment_method === "transfer") return m === "transfer" || m === "bank_transfer" || hasBank;
            if (paymentForm.payment_method === "cheque") return ["cheque", "transfer", "bank_transfer"].includes(m) || hasBank;
            return false;
          });

          return (
            <form onSubmit={handleSavePaymentStatus}>
              <header className="idme-modal-header">
                <div>
                  <h3 id="job-payment-modal-title" className="idme-modal-title">
                    Update Payment Status
                  </h3>
                  <p className="idme-modal-subtitle">
                    {paymentModalJob.job_number} · {paymentModalJob?.customer?.full_name || ""} · Total {formatCurrency(jobTotal)}
                  </p>
                </div>
                <button
                  type="button"
                  className="idme-modal-close"
                  onClick={() => setPaymentModalJob(null)}
                  disabled={paymentSaving}
                  aria-label="Close"
                >
                  <IconX size={18} />
                </button>
              </header>

              <div className="idme-modal-body" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div className="job-status-option-grid">
                  {ALL_PAYMENT_STATUSES.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`job-status-option-btn ${nextStatus === opt.value ? "active" : ""}`}
                      onClick={() =>
                        setPaymentForm((f) => ({
                          ...f,
                          payment_status: opt.value,
                          paid_amount:
                            opt.value === "PAID"
                              ? String(jobTotal)
                              : opt.value === "PARTIAL"
                                ? f.paid_amount && Number(f.paid_amount) > 0 && Number(f.paid_amount) < jobTotal
                                  ? f.paid_amount
                                  : ""
                                : "0",
                        }))
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {nextStatus === "PARTIAL" && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
                    <label className="idme-modal-field">
                      <span>Deposited / Paid Amount (ETB) *</span>
                      <input
                        className="idme-modal-input"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={paymentForm.paid_amount}
                        onChange={(e) => setPaymentForm((f) => ({ ...f, paid_amount: e.target.value }))}
                        placeholder="0.00"
                      />
                    </label>
                    <label className="idme-modal-field">
                      <span>Remaining Payment Date *</span>
                      <input
                        className="idme-modal-input"
                        type="date"
                        value={paymentForm.expected_payment_date}
                        onChange={(e) => setPaymentForm((f) => ({ ...f, expected_payment_date: e.target.value }))}
                      />
                    </label>
                  </div>
                )}

                {isPaidOrPartial && (
                  <>
                    <label className="idme-modal-field">
                      <span>Payment Method *</span>
                      <select
                        className="idme-modal-input"
                        value={paymentForm.payment_method}
                        onChange={(e) => {
                          setManualPaymentAcc(false);
                          setPaymentForm((f) => ({
                            ...f,
                            payment_method: e.target.value,
                            payment_account_id: "",
                            manual_bank_account: "",
                            payment_reference: "",
                          }));
                        }}
                      >
                        <option value="">Select payment method</option>
                        <option value="cash">Cash</option>
                        <option value="transfer">Bank Transfer</option>
                        <option value="cheque">Cheque</option>
                      </select>
                    </label>

                    {(paymentForm.payment_method === "cash" || paymentForm.payment_method === "cheque") && (
                      <label className="idme-modal-field">
                        <span>{paymentForm.payment_method === "cheque" ? "To Whom (Payee / Receiver Name) *" : "To Whom (Receiver Name) *"}</span>
                        <input
                          className="idme-modal-input"
                          value={paymentForm.payment_reference}
                          onChange={(e) => setPaymentForm((f) => ({ ...f, payment_reference: e.target.value }))}
                          placeholder="Receiver name..."
                        />
                      </label>
                    )}

                    {(paymentForm.payment_method === "transfer" || paymentForm.payment_method === "cheque") && (
                      <div className="idme-modal-field">
                        <span>{paymentForm.payment_method === "cheque" ? "By Which Account *" : "Bank Account *"}</span>
                        {!manualPaymentAcc && filteredAccs.length > 0 ? (
                          <select
                            className="idme-modal-input"
                            value={paymentForm.payment_account_id}
                            onChange={(e) => setPaymentForm((f) => ({ ...f, payment_account_id: e.target.value }))}
                          >
                            <option value="">Select backend account</option>
                            {filteredAccs.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.account_name || a.name}
                                {a.bank_name ? ` - ${a.bank_name}` : ""}
                                {a.account_number ? ` (${a.account_number})` : ""}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            className="idme-modal-input"
                            value={paymentForm.manual_bank_account}
                            onChange={(e) => setPaymentForm((f) => ({ ...f, manual_bank_account: e.target.value }))}
                            placeholder="Enter bank name & account number..."
                          />
                        )}
                        {filteredAccs.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setManualPaymentAcc((m) => !m);
                              setPaymentForm((f) => ({ ...f, payment_account_id: "", manual_bank_account: "" }));
                            }}
                            style={{ background: "none", border: "none", padding: 0, textAlign: "left", fontSize: "11.5px", color: "var(--link-accent, #2563eb)", cursor: "pointer" }}
                          >
                            {manualPaymentAcc ? "Choose from Payment Accounts" : "Enter account manually instead"}
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", padding: "8px 10px", borderRadius: "8px", background: "var(--surface-elevated, #f8fafc)", border: "1px solid var(--border-color, #e2e8f0)" }}>
                  <span>New Paid: <strong>{formatCurrency(nextPaid)}</strong></span>
                  <span>Remaining: <strong>{formatCurrency(nextRemaining)}</strong></span>
                </div>

                <label className="idme-modal-field">
                  <span>Note (optional)</span>
                  <input
                    className="idme-modal-input"
                    value={paymentForm.note}
                    onChange={(e) => setPaymentForm((f) => ({ ...f, note: e.target.value }))}
                    placeholder="Payment update note..."
                  />
                </label>

                <footer className="idme-modal-actions">
                  <button
                    type="button"
                    className="idme-modal-btn-secondary"
                    onClick={() => setPaymentModalJob(null)}
                    disabled={paymentSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="idme-modal-btn-primary"
                    disabled={paymentSaving || !nextStatus}
                  >
                    {paymentSaving ? "Saving..." : "Update Payment"}
                  </button>
                </footer>
              </div>
            </form>
          );
        })()}
      </LockedModal>
    </div>
  );
}
