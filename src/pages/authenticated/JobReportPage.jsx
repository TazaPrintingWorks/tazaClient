import { useCallback, useEffect, useMemo, useState } from "react";
import { IconRefresh, IconPrinter, IconSearch } from "@tabler/icons-react";
import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import PageHeader from "@/component/pageHeader/PageHeader";
import Loader from "@/component/Loader/Loader";
import "@/features/admin/dashboard/Dashboard.css";

const formatDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
};

export default function JobReportPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axiosInstance.get(ENDPOINTS.JOBS.GET_JOBS, {
        params: { skip: 0, limit: 200 },
      });
      const rows = Array.isArray(res.data) ? res.data : res.data?.data || res.data?.items || [];
      setJobs(rows);
    } catch (err) {
      setError(err?.response?.data?.detail || err?.message || "Could not load job report.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    axiosInstance
      .get(ENDPOINTS.JOBS.GET_JOBS, { params: { skip: 0, limit: 200 } })
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res.data) ? res.data : res.data?.data || res.data?.items || [];
        setJobs(rows);
        setError("");
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.detail || err?.message || "Could not load job report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      const cat = String(job.service_category || "PRINTING").toUpperCase();
      const status = String(job.job_status || "").toUpperCase();
      if (categoryFilter !== "ALL" && cat !== categoryFilter) return false;
      if (statusFilter !== "ALL" && status !== statusFilter) return false;
      if (!q) return true;
      return (
        String(job.job_number || "").toLowerCase().includes(q) ||
        String(job.customer?.full_name || job.customer_name || "").toLowerCase().includes(q) ||
        String(job.job_type || "").toLowerCase().includes(q)
      );
    });
  }, [jobs, search, categoryFilter, statusFilter]);

  const stats = useMemo(() => {
    const total = jobs.length;
    const printing = jobs.filter((j) => String(j.service_category || "PRINTING").toUpperCase() === "PRINTING").length;
    const garment = jobs.filter((j) => String(j.service_category || "").toUpperCase() === "GARMENT").length;
    const completed = jobs.filter((j) => ["COMPLETED", "DELIVERED"].includes(String(j.job_status || "").toUpperCase())).length;
    return { total, printing, garment, completed };
  }, [jobs]);

  const exportCsv = () => {
    const header = ["Job No.", "Customer", "Category", "Production Type", "Quantity", "Unit", "Status", "Due Date"];
    const rows = filtered.map((j) => [
      j.job_number || "",
      j.customer?.full_name || j.customer_name || "",
      j.service_category || "PRINTING",
      j.production_type || (j.sample_required === false ? "MASS_PRODUCTION" : "SAMPLE"),
      j.quantity ?? "",
      j.unit || "",
      j.job_status || "",
      formatDate(j.due_date),
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `taza-job-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mgr-dashboard page-loader-host" style={{ paddingBottom: 24 }}>
      {loading && <Loader />}
      <PageHeader
        title="Job Report"
        subtitle="Operational summary across printing, garment, sample, and mass production orders."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          "Reports",
          "Job Report",
        ]}
        actions={
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="dashboard-shortcut-btn" onClick={exportCsv} disabled={!filtered.length}>
              <IconPrinter size={15} />
              <span>Export CSV</span>
            </button>
            <button type="button" className="dashboard-shortcut-btn dashboard-shortcut-btn--primary" onClick={loadJobs} disabled={loading}>
              <IconRefresh size={15} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      <section className="mgr-kpi-grid">
        <div className="mgr-kpi-card" style={{ cursor: "default" }}>
          <span className="mgr-kpi-copy">
            <span className="mgr-kpi-label">Total Jobs</span>
            <strong className="mgr-kpi-value">{stats.total}</strong>
          </span>
        </div>
        <div className="mgr-kpi-card" style={{ cursor: "default" }}>
          <span className="mgr-kpi-copy">
            <span className="mgr-kpi-label">Print (2nd Floor)</span>
            <strong className="mgr-kpi-value">{stats.printing}</strong>
          </span>
        </div>
        <div className="mgr-kpi-card" style={{ cursor: "default" }}>
          <span className="mgr-kpi-copy">
            <span className="mgr-kpi-label">Garment (6th Floor)</span>
            <strong className="mgr-kpi-value">{stats.garment}</strong>
          </span>
        </div>
        <div className="mgr-kpi-card" style={{ cursor: "default" }}>
          <span className="mgr-kpi-copy">
            <span className="mgr-kpi-label">Completed / Delivered</span>
            <strong className="mgr-kpi-value">{stats.completed}</strong>
          </span>
        </div>
      </section>

      {error && <div className="dashboard-error-banner">{error}</div>}

      <section className="mgr-panel">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <div style={{ position: "relative", flex: "1 1 240px", maxWidth: 360 }}>
            <IconSearch size={15} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "#71717a" }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search job number or customer..."
              style={{ width: "100%", padding: "8px 10px 8px 32px", borderRadius: 8, border: "1px solid #e4e4e7", fontSize: 13 }}
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e4e4e7", fontSize: 13 }}
          >
            <option value="ALL">All Categories</option>
            <option value="PRINTING">Print (2F)</option>
            <option value="GARMENT">Garment (6F)</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #e4e4e7", fontSize: 13 }}
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="IN_DESIGN">In Design</option>
            <option value="IN_PRODUCTION">In Production</option>
            <option value="COMPLETED">Completed</option>
            <option value="DELIVERED">Delivered</option>
          </select>
        </div>

        {loading ? (
          <Loader />
        ) : filtered.length === 0 ? (
          <div className="empty-state">No jobs match the current filters.</div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Job No.</th>
                  <th>Customer</th>
                  <th>Category</th>
                  <th>Production</th>
                  <th className="text-right">Qty</th>
                  <th>Status</th>
                  <th>Due Date</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((job) => (
                  <tr key={job.id}>
                    <td><strong>{job.job_number}</strong></td>
                    <td>{job.customer?.full_name || job.customer_name || "—"}</td>
                    <td>{job.service_category === "GARMENT" ? "Garment (6F)" : "Print (2F)"}</td>
                    <td>{job.production_type === "MASS_PRODUCTION" || job.sample_required === false ? "Mass" : "Sample"}</td>
                    <td className="text-right">{job.quantity} {job.unit || ""}</td>
                    <td><span className="status-pill">{String(job.job_status || "").replaceAll("_", " ")}</span></td>
                    <td>{formatDate(job.due_date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
