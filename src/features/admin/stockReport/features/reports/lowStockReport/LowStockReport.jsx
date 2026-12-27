import KpiCard from "../../components/kpiCard/KpiCard";
import ReportTable from "../../components/reportTable/ReportTable";
import { FiAlertTriangle } from "react-icons/fi";
import "./LowStockReport.css";
import { useEffect, useState } from "react";
import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import { buildQuery } from "@/utils/queryBuilder";
import CategoryDropDown from "../../components/categoryDropDown/CategoryDropDown";
import Loader from "@/component/Loader/Loader";
const emptyLowStock = {
  meta: {
    report_title: "-",
    generated_date: "-",
    date_from: "",
    date_to: "",
    total_rows: 0,
  },
  rows: [],
  total_low_stock_items: 0,
  total_out_of_stock_items: 0,
};

export default function LowStockReport() {
  const [lowStockData, setLowStockData] = useState(emptyLowStock);
  const [loading, setLoading] = useState(false);
  const safeLowStock = lowStockData || emptyLowStock;
  const rows = Array.isArray(safeLowStock.rows) ? safeLowStock.rows : [];
  const total_low_stock_items = Number(safeLowStock.total_low_stock_items || 0);
  const total_out_of_stock_items = Number(safeLowStock.total_out_of_stock_items || 0);
  const [filter, setFilter] = useState({
    category_id: "",
  });

  useEffect(() => {
    const fetchLowStockData = async () => {
      setLoading(true);
      const params = buildQuery(filter);
      try {
        const response = await axiosInstance.get(
          ENDPOINTS.STOCK_REPORT.GET_LOW_STOCK_REPORT(params),
        );
        if (response.status === 200) {
          const payload = response.data;

          if (Array.isArray(payload)) {
            const rows = payload;
            const outOfStock = rows.filter(
              (row) => Number(row?.available_quantity || 0) <= 0,
            ).length;

            setLowStockData({
              ...emptyLowStock,
              meta: {
                ...emptyLowStock.meta,
                total_rows: rows.length,
                generated_date: new Date().toISOString(),
              },
              rows,
              total_low_stock_items: rows.length,
              total_out_of_stock_items: outOfStock,
            });
          } else {
            setLowStockData({
              ...emptyLowStock,
              ...(payload || {}),
              meta: {
                ...emptyLowStock.meta,
                ...(payload?.meta || {}),
              },
              rows: Array.isArray(payload?.rows) ? payload.rows : [],
            });
          }
        }
      } catch (error) {
        console.error("Error fetching low stock data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchLowStockData();
  }, [filter]);

  const columns = [
    { key: "item_name", label: "Item" },
    { key: "item_code", label: "Code", mono: true },
    { key: "category_name", label: "Category" },
    { key: "available_quantity", label: "On Hand", align: "right" },
    { key: "minimum_stock_level", label: "Min Level", align: "right" },
    {
      key: "shortfall",
      label: "Shortfall",
      align: "right",
      render: (r) => <span className="stk-low-shortfall">{r.shortfall}</span>,
    },
  ];

  return (
    <div className="stk-low-container">
      <div className="stk-low-header">
        <div className="stk-low-header-content">
          <h2>Low Stock Alerts</h2>
          <p>Monitor items reaching or below their minimum threshold.</p>
        </div>
        <div style={{ display: "flex", flexDirection: "row", gap: 8 }}>
          {/* <DateDropDown setFilter={setFilter} filter={filter} /> */}
          <CategoryDropDown setFilter={setFilter} filter={filter} />
        </div>
      </div>

      <div className="stk-low-kpi-grid">
        <KpiCard label="Items out of stock" value={total_out_of_stock_items} />
        <KpiCard label="Items below min" value={total_low_stock_items} />
        <KpiCard label="Total items flagged" value={rows.length} />
        <KpiCard label="Action required" value="Procurement" />
      </div>

      <div className="stk-low-card">
        <div className="stk-low-card-header">
          <FiAlertTriangle className="stk-low-icon" />
          <p className="stk-low-title">Inventory Shortfall List</p>
        </div>
        <ReportTable columns={columns} rows={rows} pagination />
        {loading && <Loader />}
      </div>
    </div>
  );
}
