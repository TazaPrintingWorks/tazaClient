import { useCallback, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconAlertTriangle, IconArrowDown, IconArrowUp } from "@tabler/icons-react";
import useAuth from "@/hooks/useAuth";

import {
  fetchDashboardStatsAsync,
  selectDashboardStatsData,
  selectDashboardStatsStatus,
  selectDashboardStatsError,
} from "../../../../stateManagement/slices/customerReport/customerReportSlice";
import { formatCompactNumber } from "@/utils/formatCompactNumber";
import "./DashboardStatsStrip.css";

function formatCurrency(value) {
  return `ETB ${formatCompactNumber(value)}`;
}

function ChangeIndicator({ value }) {
  const rounded = Math.round((value ?? 0) * 10) / 10;
  if (rounded > 0) {
    return (
      <span className="dashboard-stats-strip__change dashboard-stats-strip__change--up">
        <IconArrowUp size={14} />
        {rounded}% vs 30 days ago
      </span>
    );
  }
  if (rounded < 0) {
    return (
      <span className="dashboard-stats-strip__change dashboard-stats-strip__change--down">
        <IconArrowDown size={14} />
        {Math.abs(rounded)}% vs 30 days ago
      </span>
    );
  }
  return (
    <span className="dashboard-stats-strip__change dashboard-stats-strip__change--flat">
      0% vs 30 days ago
    </span>
  );
}

export default function DashboardStatsStrip() {
  const dispatch = useDispatch();
  const { role } = useAuth();
  const isAssistant = String(role || "").toLowerCase() === "assistant";
  const data = useSelector(selectDashboardStatsData);
  const status = useSelector(selectDashboardStatsStatus);
  const error = useSelector(selectDashboardStatsError);

  const loadData = useCallback(() => {
    dispatch(fetchDashboardStatsAsync());
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isLoading = status === "loading" || status === "idle";
  const isError = status === "failed";

  if (isLoading) {
    return (
      <div className="dashboard-stats-strip">
        {[0, 1, 2, 3].map((key) => (
          <div key={key} className="dashboard-stats-strip__skeleton" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="dashboard-stats-strip__state">
        <IconAlertTriangle size={32} />
        <p>{typeof error === "string" ? error : "Couldn't load dashboard stats."}</p>
        <button type="button" onClick={loadData}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="dashboard-stats-strip">
      <div className="dashboard-stats-strip__card">
        <p className="dashboard-stats-strip__label">Total Customers</p>
        <h3 className="dashboard-stats-strip__value">
          {formatCompactNumber(data.total_customers)}
        </h3>
        <ChangeIndicator value={data.total_customers_change} />
      </div>
      <div className="dashboard-stats-strip__card">
        <p className="dashboard-stats-strip__label">Active Customers</p>
        <h3 className="dashboard-stats-strip__value">
          {formatCompactNumber(data.active_customers)}
        </h3>
        <ChangeIndicator value={data.active_customers_change} />
      </div>
      <div className="dashboard-stats-strip__card">
        <p className="dashboard-stats-strip__label">Frequent Customers</p>
        <h3 className="dashboard-stats-strip__value">
          {formatCompactNumber(data.frequent_customers)}
        </h3>
        <ChangeIndicator value={data.frequent_customers_change} />
      </div>
      {!isAssistant && (
        <div className="dashboard-stats-strip__card">
          <p className="dashboard-stats-strip__label">Revenue (Last 30 Days)</p>
          <h3 className="dashboard-stats-strip__value">
            {formatCurrency(data.total_revenue)}
          </h3>
          <ChangeIndicator value={data.total_revenue_change} />
        </div>
      )}
    </div>
  );
}
