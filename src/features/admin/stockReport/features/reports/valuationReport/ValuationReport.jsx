import KpiCard from "../../components/kpiCard/KpiCard";
import DonutChart from "../../components/donutChart/DonutChart";
import ChartLegend from "../../components/chartLegend/ChartLegend";
import ReportTable from "../../components/reportTable/ReportTable";
import { useEffect, useState } from "react";
import { buildQuery } from "@/utils/queryBuilder";
import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import DateDropDown from "../../components/dateDropDown/DateDropDown";
import CategoryDropDown from "../../components/categoryDropDown/CategoryDropDown";

import "./ValuationReport.css";
import VatDropDown from "../../components/vatDropDown/VatDropDown";
import Loader from "@/component/Loader/Loader";
import { formatCompactCurrency } from "@/utils/formateCompactCurrency";
import { formatCompactNumber } from "@/utils/formatCompactNumber";
const EMPTY_VALUATION = {
  meta: {},
  summary: {
    total_stock_value: 0,
    total_in_cost: 0,
    total_out_cost: 0,
    total_items: 0,
    by_category: [],
  },
  rows: [],
};

export default function ValuationReport() {
  const [valuation, setValuation] = useState(EMPTY_VALUATION);
  const [loading, setLoading] = useState(false);

  const safeValuation = valuation || EMPTY_VALUATION;
  const summary = safeValuation.summary || EMPTY_VALUATION.summary;
  const rows = Array.isArray(safeValuation.rows) ? safeValuation.rows : [];
  const { total_stock_value = 0, by_category = [] } = summary;
  const [filter, setFilter] = useState({
    status: "",
    preset: "",
    date_from: "",
    date_to: "",
    vat_type: "",
    category_id: "",
  });

  // Fetch movements whenever the dateRange changes
  useEffect(() => {
    const fetchMovements = async (filter) => {
      setLoading(true);
      const query = buildQuery(filter);
      try {
        const res = await axiosInstance.get(
          ENDPOINTS.STOCK_REPORT.GET_STOCK_VALUATION_REPORT(query),
        );
        if (res.status === 200) {
          const payload = res.data?.data ?? res.data;
          if (Array.isArray(payload)) {
            const rows = payload;
            const categoryTotals = new Map();
            let totalStockValue = 0;

            for (const row of rows) {
              const stockValue = Number(row?.stock_value || 0);
              totalStockValue += stockValue;
              const category = row?.category_name || "Unassigned";
              categoryTotals.set(
                category,
                (categoryTotals.get(category) || 0) + stockValue,
              );
            }

            setValuation({
              meta: { total_rows: rows.length },
              summary: {
                total_stock_value: totalStockValue,
                total_in_cost: 0,
                total_out_cost: 0,
                total_items: rows.length,
                by_category: [...categoryTotals.entries()].map(
                  ([category_name, stock_value]) => ({
                    category_name,
                    stock_value,
                  }),
                ),
              },
              rows,
            });
          } else {
            setValuation({
              ...EMPTY_VALUATION,
              ...(payload || {}),
              summary: {
                ...EMPTY_VALUATION.summary,
                ...(payload?.summary || {}),
              },
              rows: Array.isArray(payload?.rows) ? payload.rows : [],
            });
          }
        } else {
          console.error("Failed to fetch movements:", res.statusText);
        }
      } catch (error) {
        console.error("Error fetching movements:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchMovements(filter);
  }, [filter]);

  const chartData = by_category?.map((cat, index) => ({
    label: cat.category_name,
    value: cat.stock_value,
    color: index === 0 ? "#4F46E5" : "#EF4444",
  }));

  const columns = [
    { key: "category_name", label: "Category" },
    { key: "available_quantity", label: "Qty on hand", align: "right" },
    {
      key: "unit_cost",
      label: "Unit cost",
      align: "right",
      render: (r) => `ETB ${formatCompactNumber(r?.unit_cost)}`,
    },
    {
      key: "stock_value",
      label: "Total value",
      align: "right",
      render: (r) => `ETB ${formatCompactNumber(r?.stock_value)}`,
    },
  ];

  return (
    <div className="stk-val-container">
      <div className="stk-val-header">
        <div className="stk-val-header-content">
          <h2>Stock valuation report</h2>
          <p>
            Method: Standard Cost &middot; As of 01 Jul 2026 &middot; Currency:
            ETB
          </p>
        </div>
        <div style={{ display: "flex", flexDirection: "row", gap: 8 }}>
          <DateDropDown setFilter={setFilter} filter={filter} />
          <CategoryDropDown setFilter={setFilter} filter={filter} />
          <VatDropDown setFilter={setFilter} filter={filter} />
        </div>
      </div>
      <div
        style={{
          display: "flex",
          gap: 15,
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        <div className="stk-val-kpi-grid">
          <KpiCard
            label="Total stock value"
            value={`ETB ${formatCompactNumber(total_stock_value)}`}
          />
          <KpiCard label="Total items" value={rows?.length} />
          <KpiCard label="Unique categories" value={by_category?.length} />
          <KpiCard
            label="Primary Category"
            value={by_category?.[0]?.category_name || "N/A"}
          />
        </div>

        <div className="stk-val-card">
          <p className="stk-val-title">Valuation by category</p>

          <div className="stk-val-content-grid">
            {/* Chart section - takes less width */}
            <div className="stk-val-chart-container">
              <DonutChart
                data={chartData}
                centerValue={formatCompactCurrency(total_stock_value)}
                centerLabel="total value"
              />
            </div>

            {/* Legend section - takes remaining width */}
            <div className="stk-val-legend-container">
              <ChartLegend
                data={chartData}
                formatValue={(v) => `ETB ${formatCompactNumber(v)}`}
              />
            </div>
          </div>
        </div>
      </div>

      <ReportTable columns={columns} rows={rows} pagination />
      {loading && <Loader />}
    </div>
  );
}
