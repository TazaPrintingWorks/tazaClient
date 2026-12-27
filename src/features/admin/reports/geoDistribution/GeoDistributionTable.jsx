import { METRICS, getMetricTotal, getShare } from "./metrics";
import { formatCompactNumber } from "@/utils/formatCompactNumber";
import "./GeoDistributionTable.css";

function formatCurrency(value, currency) {
  return `${currency || "ETB"} ${formatCompactNumber(value)}`;
}

export default function GeoDistributionTable({
  results,
  metric,
  unassignedCount,
  totalCustomers,
  hideRevenue = false,
}) {
  const { field } = METRICS[metric];
  const total = getMetricTotal(results, metric, totalCustomers);
  const sorted = [...results].sort((a, b) => (b[field] || 0) - (a[field] || 0));

  const unassignedShare =
    metric === "customers" ? getShare(unassignedCount, totalCustomers) : null;

  return (
    <div className="geo-distribution-table">
      <div className="geo-distribution-table__wrapper">
        <table className="geo-distribution-table__table">
          {/* make the header stick */}
          <thead className="geo-distribution-table__thead geo-distribution-table__thead--sticky">
            <tr>
              <th>Place</th>
              <th>Customers</th>
              <th>Jobs</th>
              {!hideRevenue && <th>Revenue</th>}
              <th>{metric} % of Total</th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={hideRevenue ? 4 : 5} className="geo-distribution-table__empty">
                  No results for this selection.
                </td>
              </tr>
            ) : (
              sorted.map((place) => (
                <tr key={place.name} className="geo-distribution-table__row">
                  <td>{place.name}</td>
                  <td>{formatCompactNumber(place.customer_count)}</td>
                  <td>{formatCompactNumber(place.job_count)}</td>
                  {!hideRevenue && (
                    <td>{formatCurrency(place.revenue_total, place.currency)}</td>
                  )}
                  <td>{(getShare(place[field], total) * 100).toFixed(1)}%</td>
                </tr>
              ))
            )}
            {unassignedCount > 0 && (
              <tr className="geo-distribution-table__row geo-distribution-table__row--unassigned">
                <td>Unassigned</td>
                <td>{formatCompactNumber(unassignedCount)}</td>
                <td>—</td>
                {!hideRevenue && <td>—</td>}
                <td>
                  {unassignedShare != null
                    ? `${(unassignedShare * 100).toFixed(1)}%`
                    : "—"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
