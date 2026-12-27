import "./ChartLegend.css";

/**
 * `data` is the same array passed to DonutChart: { label, value, color }.
 * `formatValue` lets callers show units, currency, or percentages.
 */
export default function ChartLegend({ data, formatValue = (v) => v }) {
  return (
    <div className="legend-container">
      {data?.map((d) => (
        <div key={d.label} className="legend-item">
          <span className="legend-label-wrapper">
            <span className="legend-dot" style={{ backgroundColor: d.color }} />
            {d.label}
          </span>
          <span className="legend-value">{formatValue(d.value)}</span>
        </div>
      ))}
    </div>
  );
}
