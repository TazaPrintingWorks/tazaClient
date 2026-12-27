import "./KpiCard.css";

/**
 * `tone="danger"` is used for values that need attention (e.g. items at
 * risk, over-budget spend) -- it tints the value and sublabel red.
 */
export default function KpiCard({ label, value, sublabel, tone = "default" }) {
  return (
    <div className="kpi-card">
      <p className="kpi-label">{label}</p>
      <p className={`kpi-value ${tone}`}>{value}</p>
      {sublabel && <p className={`kpi-sublabel ${tone}`}>{sublabel}</p>}
    </div>
  );
}
