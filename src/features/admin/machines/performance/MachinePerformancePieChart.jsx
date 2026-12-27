import "./MachinePerformancePieChart.css";

// Colors cycle across machines — same palette on every chart, so if a
// machine's color repeats across charts by coincidence that's fine, no
// meaning is attached to which color goes to which machine globally.
const SLICE_COLORS = [
  "#3267F8",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
  "#84cc16",
];

// Converts a polar angle (degrees, 0° = top, clockwise) + radius into an
// SVG x/y coordinate centered on (cx, cy). SVG arcs need cartesian points,
// not angles, so this conversion is required before building the path.
const polarToCartesian = (cx, cy, r, angleDeg) => {
  const rad = ((angleDeg - 90) * Math.PI) / 180; // -90 so 0° starts at 12 o'clock, not 3 o'clock
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
};

// Builds the SVG path "d" attribute for one pie slice, from startAngle to
// endAngle (both cumulative degrees around the circle, increasing clockwise).
const describeSlice = (cx, cy, r, startAngle, endAngle) => {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0; // SVG needs to know if the slice is >180° to draw the arc the right way round
  return `M${cx},${cy} L${start.x},${start.y} A${r},${r} 0 ${largeArcFlag} 1 ${end.x},${end.y} Z`;
};

/**
 * Plain pie chart (no donut hole) for one metric across machines.
 * data: [{ name, value }] — one entry per machine, value must be a positive number to render.
 * formatValue: optional (value) => string, used only in the legend text.
 */
const MachinePerformancePieChart = ({
  title,
  data,
  formatValue = (v) => v,
  emptyMessage = "No data yet.",
}) => {
  const cx = 90; // center of the 180x180 viewBox
  const cy = 90;
  const r = 80; // leaves a small margin so the circle doesn't clip at the SVG edge

  // Zero/negative values would produce zero-width slices anyway, so filter
  // them out up front — keeps the legend from listing machines with nothing to show.
  const chartable = (data || [])
    .map((d) => ({ ...d, value: Number(d?.value) || 0 }))
    .filter((d) => d.value > 0);
  const total = chartable.reduce((sum, d) => sum + d.value, 0);

  // Walk through machines in order, accumulating the angle so each slice
  // starts exactly where the previous one ended (no gaps, no overlaps).
  const slices = chartable.reduce((result, d, i) => {
    const previousEndAngle = result.length
      ? result[result.length - 1].endAngle
      : 0;
    const fraction = total > 0 ? d.value / total : 0;
    const startAngle = previousEndAngle;
    const endAngle = startAngle + fraction * 360;
    result.push({
      ...d,
      startAngle,
      endAngle,
      fraction,
      color: SLICE_COLORS[i % SLICE_COLORS.length],
    });
    return result;
  }, []);

  return (
    <div className="ppc-card">
      <h4 className="ppc-title">{title}</h4>

      {slices.length === 0 ? (
        <div className="ppc-empty">{emptyMessage}</div>
      ) : (
        <div className="ppc-body">
          <svg
            className="ppc-svg"
            viewBox="0 0 180 180"
            role="img"
            aria-label={title}
          >
            {slices.length === 1 ? (
              // A single 100% slice can't be drawn as an SVG arc (start angle
              // == end angle after a full loop), so render a plain circle instead.
              <circle cx={cx} cy={cy} r={r} fill={slices[0].color} />
            ) : (
              slices.map((s) => (
                <path
                  key={s.name}
                  d={describeSlice(cx, cy, r, s.startAngle, s.endAngle)}
                  fill={s.color}
                />
              ))
            )}
          </svg>

          <ul className="ppc-legend">
            {slices.map((s) => (
              <li key={s.name} className="ppc-legend-row">
                <span className="ppc-dot" style={{ background: s.color }} />
                <span className="ppc-legend-name">{s.name}</span>
                <span className="ppc-legend-value">
                  {formatValue(s.value)} · {Math.round(s.fraction * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default MachinePerformancePieChart;
