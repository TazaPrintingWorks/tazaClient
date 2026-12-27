import MonthlyRevenueChart from "./MonthlyRevenueChart";
import CustomerBySubCity from "./CustomerBySubCity";
import RevenueOverview from "./RevenueOverview";
import "./ChartsRow.css";
import StockMovementBarChart from "./StockMovementBarChart";

export default function SecondChartsRow({ charts }) {
  if (!charts) return null;
  const movementTrend = charts.movement_trend;
  const hasData =
    charts.monthly_revenue != null ||
    charts.customer_by_sub_city != null ||
    charts.revenue_overview != null ||
    movementTrend != null;

  return (
    hasData && (
      <div className="charts-grid">
        {charts.monthly_revenue == null ? null : (
          <MonthlyRevenueChart monthly={charts.monthly_revenue} />
        )}
        {charts.customer_by_sub_city != null && (
          <CustomerBySubCity subCity={charts.customer_by_sub_city} />
        )}
        {charts.revenue_overview != null && (
          <RevenueOverview overview={charts.revenue_overview} />
        )}

        {movementTrend && (
          <StockMovementBarChart movementTrend={movementTrend} />
        )}
      </div>
    )
  );
}
