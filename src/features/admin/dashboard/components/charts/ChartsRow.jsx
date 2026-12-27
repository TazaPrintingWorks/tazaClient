import Panel from "../Panel";
import PieChartFull from "./PieChartFull";
import DonutChart from "../DonutChart";
import { formatCompactETB } from "../../utils/format";
import "./ChartsRow.css";

const VAT_COLORS = ["var(--success)", "var(--brand-indigo)"];
const PAYMENT_COLORS = ["var(--success)", "var(--warning)", "var(--error)"];
const MACHINE_COLORS = [
  "var(--brand-indigo)",
  "var(--brand-violet)",
  "var(--warning)",
  "var(--success)",
  "var(--brand-navy)",
];

export default function ChartsRow({ charts, onExplore }) {
  if (!charts) return null;

  const { vat_vs_non_vat, payment_status, machine_revenue } = charts;
  const hasData =
    vat_vs_non_vat != null ||
    machine_revenue != null ||
    payment_status != null;

  return (
    hasData && (
      <div className="charts-grid">
        {vat_vs_non_vat == null ? null : (
          <Panel title="VAT vs Non-VAT">
            <PieChartFull
              slices={vat_vs_non_vat?.slices || []}
              colors={VAT_COLORS}
            />
          </Panel>
        )}

        {payment_status == null ? null : (
          <Panel title="Payment Status">
            <PieChartFull
              slices={payment_status?.slices || []}
              colors={PAYMENT_COLORS}
            />
          </Panel>
        )}

        {machine_revenue == null ? null : (
          <Panel title="Machine Revenue" onExplore={onExplore}>
            <DonutChart
              slices={machine_revenue?.slices || []}
              colors={MACHINE_COLORS}
              centerLabel={formatCompactETB(machine_revenue?.total || 0)}
              centerSubLabel="Total"
            />
          </Panel>
        )}
      </div>
    )
  );
}
