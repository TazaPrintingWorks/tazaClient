import { formatCompactCurrency } from "@/utils/formateCompactCurrency";
import { formatCompactNumber } from "@/utils/formatCompactNumber";
import { useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";

const STOCK_IN_COLOR = "#22c55e";
const STOCK_OUT_COLOR = "#ef4444";

export default function StockMovementBarChart({ movementTrend }) {
  const data = useMemo(() => {
    if (!movementTrend) return [];

    const stockOutMap = Object.fromEntries(
      (movementTrend.stock_out || []).map((item) => [item.label, item.value]),
    );

    return (movementTrend.stock_in || []).map((item) => ({
      date: item.label,
      stockIn: item.value,
      stockOut: stockOutMap[item.label] ?? 0,
    }));
  }, [movementTrend]);

  if (!data.length) return null;

  return (
    <div
      style={{
        backgroundColor: "white",
        padding: "20px 30px",
        borderRadius: 14,
        boxShadow: "0px 2px 7px 5px rgba(79, 70, 229, 0.1)",
      }}
    >
      <h4>Stock Movement Trend</h4>

      <ResponsiveContainer width="100%" height={340}>
        <BarChart
          data={data}
          margin={{
            top: 20,
            right: 20,
            left: 0,
            bottom: 10,
          }}
          barGap={4}
        >
          <CartesianGrid strokeDasharray="3 3" />

          <XAxis dataKey="date" tickFormatter={(value) => value.slice(5)} />

          <YAxis tickFormatter={formatCompactCurrency} />

          <Tooltip
            formatter={(value) => [formatCompactNumber(value), undefined]}
          />

          <Legend />

          <Bar
            dataKey="stockIn"
            name="Stock In"
            fill={STOCK_IN_COLOR}
            radius={[4, 4, 0, 0]}
          />

          <Bar
            dataKey="stockOut"
            name="Stock Out"
            fill={STOCK_OUT_COLOR}
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
