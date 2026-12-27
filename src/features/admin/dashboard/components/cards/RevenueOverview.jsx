import Panel from "../Panel";
import DonutChart from "../DonutChart";

const COLORS = [
  "var(--brand-violet)",
  "var(--success)",
  "var(--brand-indigo)",
  "var(--warning)",
  "var(--error)",
];

export default function RevenueOverview({ overview, onExplore }) {
  if (!overview) return null;

  return (
    <Panel title="Revenue Overview (This Month)" onExplore={onExplore}>
      <DonutChart
        slices={overview.slices || []}
        colors={COLORS}
        centerLabel={String(overview.total_jobs ?? 0)}
        centerSubLabel="Total"
      />
    </Panel>
  );
}
