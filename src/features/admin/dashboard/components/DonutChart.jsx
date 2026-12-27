import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { formatETB, formatPct } from "../utils/format";
import "./DonutChart.css";

const DEFAULT_COLORS = [
  "var(--brand-indigo)",
  "var(--success)",
  "var(--warning)",
  "var(--error)",
  "var(--brand-violet)",
  "var(--brand-navy)",
];

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { name, value, payload: raw } = payload[0];
  return (
    <div className="donut-tooltip">
      <div className="donut-tooltip-title">{name}</div>
      <div className="donut-tooltip-value">
        {formatETB(value)} · {formatPct(raw.pct)}
      </div>
    </div>
  );
}

export default function DonutChart({
  slices = [],
  centerLabel,
  centerSubLabel,
  colors = DEFAULT_COLORS,
  size = 150,
}) {
  const hasData = slices.some((s) => s.value > 0);

  return (
    <div className="chart-with-legend">
      <div
        className="chart-area"
        style={{ width: size, height: size, position: "relative" }}
      >
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="label"
                innerRadius="62%"
                outerRadius="100%"
                paddingAngle={slices.length > 1 ? 2 : 0}
                stroke="none"
                startAngle={90}
                endAngle={-270}
              >
                {slices.map((s, i) => (
                  <Cell key={s.label} fill={colors[i % colors.length]} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="donut-empty" />
        )}
        {centerLabel && (
          <div className="donut-center-label">
            <span className="donut-center-value">{centerLabel}</span>
            {centerSubLabel && (
              <span className="donut-center-sub">{centerSubLabel}</span>
            )}
          </div>
        )}
      </div>

      <div className="legend-list">
        {slices.map((s, i) => (
          <div className="legend-row" key={s.label}>
            <span
              className="legend-dot"
              style={{ background: colors[i % colors.length] }}
            />
            <span>
              <span className="legend-text">{s.label}</span>
              <span className="legend-sub">
                {formatPct(s.pct)} · {formatETB(s.value)}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
