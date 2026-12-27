import { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Dot,
} from "recharts";
import Panel from "../Panel";
import { formatCompactETB, formatETB } from "../../utils/format";
import "./MonthlyRevenueChart.css";
import DropDown from "@/component/dropDown/DropDown";

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-title">{label}</div>
      <div>{formatETB(payload[0].value)}</div>
    </div>
  );
}

function PeakDot(props) {
  const { cx, cy, payload, peakLabel } = props;

  if (!payload?.isPeak) return null;

  return (
    <g>
      <Dot
        cx={cx}
        cy={cy}
        r={4}
        fill="var(--brand-indigo)"
        stroke="var(--white)"
        strokeWidth={2}
      />
      <text
        x={cx}
        y={cy - 14}
        textAnchor="middle"
        className="monthly-peak-label"
      >
        {peakLabel}
      </text>
    </g>
  );
}

export default function MonthlyRevenueChart({ monthly }) {
  const value = {
    this_year: { value: "this_year", label: "This Year" },
    last_year: { value: "last_year", label: "Last Year" },
  };

  const [selected, setSelected] = useState(value.this_year.value);
  const { data, peak } = useMemo(() => {
    const rows = (monthly?.[selected] || []).map((m) => ({
      label: m.label,
      value: m.value,
    }));
    const maxRow = rows.reduce(
      (max, r) => (r.value > (max?.value ?? -1) ? r : max),
      null,
    );
    const withFlag = rows.map((r) => ({
      ...r,
      isPeak: maxRow && r.label === maxRow.label && r.value > 0,
    }));
    return { data: withFlag, peak: maxRow };
  }, [monthly, selected]);

  const peakLabel = peak
    ? `${peak.label} · ${formatCompactETB(peak.value)}`
    : "";

  return (
    <Panel
      title={
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
          <p>Monthly Revenue</p>
          <DropDown
            selected={selected}
            data={[value.last_year, value.this_year]}
            onSelect={(value) => setSelected(value)}
          />
        </div>
      }
    >
      <div className="monthly-chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 24, right: 8, left: 0, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border)"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={formatCompactETB}
              tick={{ fontSize: 11, fill: "var(--text-muted)" }}
              axisLine={false}
              tickLine={false}
              width={60}
            />
            <Tooltip
              content={<CustomTooltip />}
              cursor={{ stroke: "var(--brand-light)", strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke="var(--brand-indigo)"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "var(--brand-indigo)", strokeWidth: 0 }}
              activeDot={{ r: 5 }}
              label={(props) => <PeakDot {...props} peakLabel={peakLabel} />}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
