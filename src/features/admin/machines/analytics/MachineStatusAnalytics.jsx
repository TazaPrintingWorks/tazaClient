import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
// Reusing IconClock since it's already imported/used elsewhere in Machine.jsx —
// avoids pulling in an icon name we haven't confirmed exists in the installed
// @tabler/icons-react version.
import { IconClock } from "@tabler/icons-react";

// Redux wiring added in machinesSlice.js for this ticket (IDMP-36)
import {
  fetchMachineStatusAnalyticsAsync,
  selectStatusAnalytics,
  selectAnalyticsLoading,
  selectAnalyticsError,
} from "@/stateManagement/slices/machine/machinesSlice";

import "./MachineStatusAnalytics.css";

// Same color palette as MachineStatusBadge.jsx so the widget visually matches
// the status badges already used in the machines table.
const STATUS_COLORS = {
  active: "#065f46",
  inactive: "#92400e",
  maintenance: "#1e40af",
  retired: "#991b1b",
};

// One row of the breakdown: colored dot + label, count, percentage, and a
// simple CSS progress bar (no charting library needed for this).
const StatusRow = ({ status, count, percentage }) => {
  const color = STATUS_COLORS[status] || "#374151"; // fallback grey for unknown statuses

  return (
    <div className="msa-row">
      <div className="msa-row-top">
        <span className="msa-row-label">
          {/* colored dot matches the status's badge color */}
          <span className="msa-dot" style={{ background: color }} />
          {status}
        </span>
        <span className="msa-row-value">
          {count} · {percentage}%
        </span>
      </div>
      <div className="msa-bar-track">
        <div
          className="msa-bar-fill"
          style={{ width: `${percentage}%`, background: color }}
        />
      </div>
    </div>
  );
};

const MachineStatusAnalytics = () => {
  const dispatch = useDispatch();

  // Pull analytics data + loading/error flags from the dedicated slice
  const analytics = useSelector(selectStatusAnalytics);
  const loading = useSelector(selectAnalyticsLoading);
  const error = useSelector(selectAnalyticsError);

  // Fetch once on mount — this widget owns its own data, independent of the
  // paginated machines table above it on the page.
  useEffect(() => {
    dispatch(fetchMachineStatusAnalyticsAsync());
  }, [dispatch]);

  // status_breakdown comes pre-shaped from the backend as
  // [{ status, count, percentage }, ...] — just render it directly.
  const breakdown = analytics.status_breakdown || [];

  return (
    <div className="msa-card">
      {/* Loading overlay sits on top of whatever was last rendered, so the
          widget doesn't flash empty on refetch */}
      {loading && <div className="msa-loading-overlay">Loading analytics…</div>}

      <div className="msa-header">
        <h3 className="msa-title">Machine Status Analytics</h3>

        {/* Highlight machines whose next_service is today or overdue */}
        <span className="msa-due-pill">
          <IconClock size={14} stroke={2} />
          {analytics.due_for_service} due for service
        </span>
      </div>

      {error ? (
        // Error state — keep it simple, matches the toast/error styling used elsewhere
        <div className="msa-error">
          Couldn&apos;t load status analytics: {error}
        </div>
      ) : breakdown.length === 0 && !loading ? (
        // Empty state — happens on a fresh install with no machines yet
        <div className="msa-empty">No machine data available yet.</div>
      ) : (
        <>
          {/* Top-line totals: live fleet size vs. soft-deleted machines */}
          <div className="msa-meta">
            <span>
              Live fleet: <strong>{analytics.total}</strong>
            </span>
            <span>
              Soft-deleted: <strong>{analytics.soft_deleted}</strong>
            </span>
          </div>

          {/* Per-status breakdown with progress bars */}
          <div className="msa-breakdown">
            {breakdown.map((item) => (
              <StatusRow
                key={item.status}
                status={item.status}
                count={item.count}
                percentage={item.percentage}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default MachineStatusAnalytics;
