import "./DonutChart.css";

/**
 * Lightweight donut chart, no charting library required.
 */
export default function DonutChart({
  data,
  centerValue,
  centerLabel,
  size = 190,
  thickness = 34,
}) {
  const total = data?.reduce((sum, d) => sum + d.value, 0) || 0;

  let cumulative = 0;
  const stops =
    data?.length &&
    data
      .map((d) => {
        const start = total > 0 ? (cumulative / total) * 360 : 0;
        cumulative += d.value;
        const end = total > 0 ? (cumulative / total) * 360 : 0;
        return `${d.color} ${start}deg ${end}deg`;
      })
      .join(", ");

  const gradient =
    total > 0
      ? `conic-gradient(${stops})`
      : "conic-gradient(#E2E8F0 0deg 360deg)";

  return (
    <div className="donut-container" style={{ width: size, height: size }}>
      <div className="donut-ring" style={{ background: gradient }} />
      <div
        className="donut-center"
        style={{
          top: thickness,
          left: thickness,
          right: thickness,
          bottom: thickness,
        }}
      >
        <span className="donut-value">{centerValue}</span>
        <span className="donut-label">{centerLabel}</span>
      </div>
    </div>
  );
}
