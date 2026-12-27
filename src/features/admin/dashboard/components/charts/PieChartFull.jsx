import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { formatETB, formatPct } from "../../utils/format";
import "./PieChartFull.css";

const DEFAULT_COLORS = [
  "var(--success)",
  "var(--brand-indigo)",
  "var(--warning)",
  "var(--error)",
  "var(--brand-violet)",
];

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { name, value, payload: raw } = payload[0];
  return (
    <div className="pie-tooltip">
      <div className="pie-tooltip-title">{name}</div>
      <div className="pie-tooltip-value">
        {formatETB(value)} · {formatPct(raw.pct)}
      </div>
    </div>
  );
}

export default function PieChartFull({
  slices = [],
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
                innerRadius={0}
                outerRadius="100%"
                stroke="var(--white)"
                strokeWidth={2}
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
          <div className="pie-empty" />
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
              <br />
              <span className="legend-sub">
                {formatETB(s.value)} ({formatPct(s.pct)})
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
