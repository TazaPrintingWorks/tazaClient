import axiosInstance from "../../../api/axiosInstance";
import ENDPOINTS from "../../../constants/endpoints";

const machinesService = {
  // Existing paginated/filtered machine list fetcher — unchanged
  fetchMachines: async ({
    page = 1,
    itemPerPage = 10,
    search = null,
    status = "",
  } = {}) => {
    const res = await axiosInstance.get(ENDPOINTS.MACHINES.BASE, {
      params: {
        page,
        itemPerPage,
        search,
        status,
      },
    });

    return res.data;
  },

  // NEW — fetches the busy/revenue/material/turnaround breakdown per machine.
  // dateFrom/dateTo are optional ISO strings; omit them to get all-time stats.
  fetchPerformanceAnalytics: async ({
    dateFrom = null,
    dateTo = null,
  } = {}) => {
    const res = await axiosInstance.get(
      ENDPOINTS.MACHINES.PERFORMANCE_ANALYTICS,
      {
        params: {
          date_from: dateFrom, // axios drops null params automatically, matches the FastAPI Optional[datetime] query params
          date_to: dateTo,
        },
      },
    );

    const payload = res.data;
    const rawMachines = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.machines)
        ? payload.machines
        : Array.isArray(payload?.rows)
          ? payload.rows
          : [];

    // I keep a stable client shape even when the Node endpoint returns rows.
    return {
      machines: rawMachines.map((m) => ({
        ...m,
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
      })),
    };
  },
  // NEW (IDMP-36): hits GET /machines/analytics/status-summary
  // Returns { total, active, inactive, maintenance, retired, soft_deleted, due_for_service, status_breakdown }
  fetchStatusAnalytics: async () => {
    // No params needed — backend aggregates over the live (non soft-deleted) fleet
    const res = await axiosInstance.get(ENDPOINTS.MACHINES.STATUS_ANALYTICS);
    const payload = res.data;
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.status_breakdown)
        ? payload.status_breakdown
        : Array.isArray(payload?.rows)
          ? payload.rows
          : [];

    // I normalize array/object responses into the widget's stable shape.
    const counts = { active: 0, inactive: 0, maintenance: 0, retired: 0 };
    rows.forEach((row) => {
      const status = String(row.status ?? row.name ?? "").toLowerCase();
      if (status in counts) counts[status] = Number(row.count ?? row.value ?? 0);
    });
    const total = Number(
      payload?.total ?? Object.values(counts).reduce((sum, value) => sum + value, 0),
    );

    return {
      total,
      active: Number(payload?.active ?? counts.active),
      inactive: Number(payload?.inactive ?? counts.inactive),
      maintenance: Number(payload?.maintenance ?? counts.maintenance),
      retired: Number(payload?.retired ?? counts.retired),
      soft_deleted: Number(payload?.soft_deleted ?? 0),
      due_for_service: Number(payload?.due_for_service ?? 0),
      status_breakdown: rows.map((row) => ({
        status: String(row.status ?? row.name ?? "unknown").toLowerCase(),
        count: Number(row.count ?? row.value ?? 0),
        percentage: total ? Number(((Number(row.count ?? row.value ?? 0) / total) * 100).toFixed(1)) : 0,
      })),
    };
  },
};

export default machinesService;
