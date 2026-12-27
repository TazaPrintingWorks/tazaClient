import { METRICS } from "./metrics";
import "./MetricSelect.css";

export default function MetricSelect({ metric, onChange, hideRevenue = false }) {
  return (
    <select
      className="metric-select"
      aria-label="Metric"
      value={metric}
      onChange={(e) => onChange(e.target.value)}
    >
      {Object.entries(METRICS)
        .filter(([key]) => !(hideRevenue && key === "revenue"))
        .map(([key, { label }]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
    </select>
  );
}
