import { useEffect, useState } from "react";
import KpiCard from "../../components/kpiCard/KpiCard";
import DonutChart from "../../components/donutChart/DonutChart";
import ChartLegend from "../../components/chartLegend/ChartLegend";
import { MovementBadge } from "../../components/statusBadge/StatusBadge";
import ReportTable from "../../components/reportTable/ReportTable";
import { FiBox } from "react-icons/fi";
import "./MovementsReport.css";
import axiosInstance from "@/api/axiosInstance";
import { buildQuery } from "@/utils/queryBuilder";
import ENDPOINTS from "@/constants/endpoints";
import DateDropDown from "../../components/dateDropDown/DateDropDown";
import CategoryDropDown from "../../components/categoryDropDown/CategoryDropDown";
import RegisterdByDropDown from "../../components/registerdByDropDown/RegisterdByDropDown";
import Loader from "@/component/Loader/Loader";

export default function MovementsReport() {
  const emptyMovements = {
    rows: [],
    total_in: 0,
    total_out: 0,
    total_adjustment: 0,
  };
  const [loading, setLoading] = useState(false);
  const [movements, setMovements] = useState(emptyMovements);
  const { rows, total_in, total_out, total_adjustment } = movements;
  const netChange = total_in - total_out - total_adjustment;
  const [filter, setFilter] = useState({
    status: "",
    preset: "",
    date_from: "",
    date_to: "",
    category_id: "",
    registered_by: "",
  });

  // Fetch movements whenever the dateRange changes
  useEffect(() => {
    const fetchMovements = async (filter) => {
      setLoading(true);
      const query = buildQuery(filter);
      try {
        const res = await axiosInstance.get(
          ENDPOINTS.STOCK_REPORT.GET_STOCK_MOVEMENT_HISTORY_REPORT(query),
        );
        if (res.status === 200) {
          setMovements(res.data);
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

  const byType = [
    { label: "Stock In", value: total_in, color: "#4F46E5" },
    { label: "Stock Out", value: total_out, color: "#F59E0B" },
    { label: "Adjustment", value: total_adjustment, color: "#EF4444" },
  ];

  const columns = [
    {
      key: "movement_date",
      label: "Date",
      render: (r) => formatDate(r.movement_date),
    },
    { key: "item_name", label: "Item" },
    {
      key: "movement_type",
      label: "Type",
      render: (r) => <MovementBadge type={r.movement_type} />,
    },
    { key: "quantity", label: "Qty", align: "right" },
    { key: "item_code", label: "Code", mono: true },
    { key: "total_cost", label: "Total Cost" },
  ];

  return (
    <div className="stk-movements-report-container">
      <div className="stk-movements-report-header">
        <div>
          <h2>Stock movement report</h2>
          <p className="stk-meta-info">
            <FiBox /> All items
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexDirection: "row" }}>
          <DateDropDown setFilter={setFilter} filter={filter} />
          <CategoryDropDown setFilter={setFilter} filter={filter} />
          <RegisterdByDropDown setFilter={setFilter} filter={filter} />
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 15,
          width: "100%",
          justifyContent: "space-between",
          alignmentBaseline: "baseline",
        }}
      >
        <div style={{ flex: 1 }} className="stk-movements-report-kpi-grid">
          <KpiCard label="Total stock in" value={`${total_in} units`} />
          <KpiCard label="Total stock out" value={`${total_out} units`} />
          <KpiCard label="Adjustments" value={`${total_adjustment} units`} />
          <KpiCard
            label="Net change"
            value={`${netChange >= 0 ? "+" : ""}${netChange} units`}
          />
        </div>

        <div className="stk-movements-report-split-card">
          <p className="stk-movements-report-split-title">Total units moved</p>

          <div className="stk-movements-report-chart-wrapper">
            <div
              style={{
                flex: 1,
                justifyContent: "center",
                display: "flex",
              }}
            >
              <DonutChart
                data={byType}
                centerValue={total_in + total_out + total_adjustment}
                centerLabel="units moved"
              />
            </div>
            <ChartLegend data={byType} formatValue={(v) => `${v} units`} />
          </div>
        </div>
      </div>

      <ReportTable columns={columns} rows={rows} pagination />
      {loading && <Loader />}
    </div>
  );
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
