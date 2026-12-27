
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";

import {
  fetchMachinePerformanceAsync,
  selectMachinePerformance,
  selectMachinePerformanceLoading,
  selectMachinePerformanceFetched,
} from "@/stateManagement/slices/machine/machinesSlice";

import MachinePerformancePieChart from "./MachinePerformancePieChart";
import { formatCompactNumber, formatCompactCurrency } from "@/utils/formatCompactNumber";
import "./MachinePerformanceAnalytics.css";
import Loader from "@/component/Loader/Loader";
import useInitialPageLoader from "@/hooks/useInitialPageLoader";

const PAGE_SIZES = [5, 10, 20, 50];

const formatMoney = (value) =>
  value == null ? "—" : formatCompactCurrency(value);

const formatHours = (value) =>
  value == null ? "—" : `${formatCompactNumber(value)}h`;

const MachinePerformanceAnalytics = () => {
  const dispatch = useDispatch();
  const performance = useSelector(selectMachinePerformance);
  const loading = useSelector(selectMachinePerformanceLoading);
  const hasFetched = useSelector(selectMachinePerformanceFetched);
  const pagePreloading = useInitialPageLoader();

  // Client-side pagination state — the backend returns every machine in one
  // response for this endpoint, so we page through it locally instead of
  // adding page/itemPerPage params to an endpoint that doesn't support them yet.
  const [page, setPage] = useState(1);
  const [itemPerPage, setItemPerPage] = useState(10);

  useEffect(() => {
    if (hasFetched) return; // already loaded this session — don't refetch on remount
    dispatch(fetchMachinePerformanceAsync());
  }, [dispatch, hasFetched]);

  if ((pagePreloading || loading) && !performance) {
    return <div className="mpa-loading page-loader-host"><Loader /></div>;
  }

  if (!performance) {
    return null;
  }

  // I normalize both the FastAPI-compatible shape and the current Node shape
  // so analytics never crashes when the backend payload evolves.
  const machines = Array.isArray(performance)
    ? performance
    : Array.isArray(performance?.machines)
      ? performance.machines
      : Array.isArray(performance?.rows)
        ? performance.rows
        : [];

  const normalizedMachines = machines.map((m) => ({
    machine_id: m.machine_id ?? m.id ?? m.machine_code ?? m.machine_name,
    machine_name: m.machine_name ?? m.name ?? "Unknown machine",
    job_count: Number(m.job_count ?? m.jobs ?? 0),
    total_revenue: Number(m.total_revenue ?? m.revenue ?? m.revenue_total ?? 0),
    total_material_cost: Number(m.total_material_cost ?? m.material_cost ?? 0),
    avg_turnaround_hours:
      m.avg_turnaround_hours != null
        ? Number(m.avg_turnaround_hours)
        : m.avg_turnaround_days != null
          ? Number(m.avg_turnaround_days) * 24
          : null,
  }));

  const jobsData = normalizedMachines.map((m) => ({
    name: m.machine_name,
    value: m.job_count,
  }));
  const revenueData = normalizedMachines.map((m) => ({
    name: m.machine_name,
    value: m.total_revenue,
  }));
  const materialData = normalizedMachines.map((m) => ({
    name: m.machine_name,
    value: m.total_material_cost,
  }));
  const turnaroundData = normalizedMachines
    .filter((m) => m.avg_turnaround_hours != null)
    .map((m) => ({ name: m.machine_name, value: m.avg_turnaround_hours }));

  const total = normalizedMachines.length;
  const totalPages = Math.max(Math.ceil(total / itemPerPage), 1);
  const currentPage = Math.min(page, totalPages);
  const start = total === 0 ? 0 : (currentPage - 1) * itemPerPage + 1;
  const end = Math.min(currentPage * itemPerPage, total);
  const pagedMachines = normalizedMachines.slice(
    (currentPage - 1) * itemPerPage,
    currentPage * itemPerPage,
  );

  return (
    <div className="mpa-wrap page-loader-host">
      {pagePreloading && <Loader />}
      <div className="mpa-pie-grid">
        <MachinePerformancePieChart
          title="Busiest Machines (by job count)"
          data={jobsData}
          formatValue={(v) => `${formatCompactNumber(v)} jobs`}
          emptyMessage="No jobs recorded yet."
        />
        <MachinePerformancePieChart
          title="Revenue by Machine"
          data={revenueData}
          formatValue={formatMoney}
          emptyMessage="No priced jobs yet."
        />
        <MachinePerformancePieChart
          title="Material Cost by Machine"
          data={materialData}
          formatValue={formatMoney}
          emptyMessage="No material usage recorded yet."
        />
        <MachinePerformancePieChart
          title="Avg Turnaround by Machine"
          data={turnaroundData}
          formatValue={formatHours}
          emptyMessage="No completed jobs yet."
        />
      </div>

      <div className="mpa-table-card">
        <table className="mpa-table">
          <thead>
            <tr>
              <th>Machine</th>
              <th>Jobs</th>
              <th>Revenue</th>
              <th>Material Cost</th>
              <th>Avg Turnaround</th>
            </tr>
          </thead>
          <tbody>
            {pagedMachines.length === 0 ? (
              <tr>
                <td colSpan={5} className="mpa-empty">
                  No performance data yet.
                </td>
              </tr>
            ) : (
              pagedMachines.map((m) => (
                <tr key={m.machine_id}>
                  <td className="mpa-td-name">{m.machine_name}</td>
                  <td>{m.job_count}</td>
                  <td>{formatMoney(m.total_revenue)}</td>
                  <td>{formatMoney(m.total_material_cost)}</td>
                  <td>{formatHours(m.avg_turnaround_hours)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Same pagination bar layout/classes as MachinesPagination.jsx, but
            driven entirely by local state since this table's data is already
            fully loaded — no fetch dispatched on page change. */}
        <div className="mp-bar">
          <span className="mp-info">
            Showing {start} to {end} of {total} entries
          </span>
          <div className="mp-controls">
            <button
              className="mp-btn"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <IconChevronLeft size={15} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                className={`mp-btn ${p === currentPage ? "active" : ""}`}
                onClick={() => setPage(p)}
              >
                {p}
              </button>
            ))}
            <button
              className="mp-btn"
              disabled={currentPage >= totalPages}
              onClick={() => setPage(currentPage + 1)}
            >
              <IconChevronRight size={15} />
            </button>
          </div>
          <select
            className="mp-size-select"
            value={itemPerPage}
            onChange={(e) => {
              setItemPerPage(Number(e.target.value));
              setPage(1);
            }}
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s} / page
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};

export default MachinePerformanceAnalytics;
