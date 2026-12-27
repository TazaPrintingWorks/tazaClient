import { useToast } from "@/hooks/useToast";
import StockSearchFilters, { applyStockSearch } from "../../components/stockSearchFilters/StockSearchFilters";
import { useEffect, useMemo, useState } from "react";
import { FiPackage } from "react-icons/fi";

import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import { buildQuery } from "@/utils/queryBuilder";

import Loader from "@/component/Loader/Loader";

import "./AvailableStockReport.css";
import CategoryDropDown from "../../components/categoryDropDown/CategoryDropDown";
import KpiCard from "../../components/kpiCard/KpiCard";
import ReportTable from "../../components/reportTable/ReportTable";
import VatDropDown from "../../components/vatDropDown/VatDropDown";
import { formatCompactNumber } from "@/utils/formatCompactNumber";

const emptyAvailableStock = {
  meta: {
    report_title: "-",
    generated_date: "-",
    date_from: "",
    date_to: "",
    total_rows: 0,
  },
  rows: [],
  total_stock_value: 0,
  total_items: 0,
};

export default function AvailableStockReport() {
  const [availableStock, setAvailableStock] = useState(emptyAvailableStock);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState("all");

  const rows = Array.isArray(availableStock?.rows) ? availableStock.rows : [];
  const visibleRows = useMemo(() => applyStockSearch(rows, search, availability), [rows, search, availability]);
  const total_stock_value = Number(availableStock?.total_stock_value || 0);
  const total_items = Number(availableStock?.total_items || 0);

  const [filter, setFilter] = useState({
    preset: "all",
    vat_type: "all",
    category_id: "all",
  });

  useEffect(() => {
    const fetchAvailableStock = async () => {
      setLoading(true);

      try {
        const params = buildQuery(filter);

        const response = await axiosInstance.get(
          ENDPOINTS.STOCK_REPORT.GET_AVAILABLE_STOCK_REPORT(params),
        );

        if (response.status === 200) {
          setAvailableStock(response.data);
        }
      } catch (error) {
        showToast("error", error.response?.data?.detail || "Unable to load available stock. Please check your connection.");
      } finally {
        setLoading(false);
      }
    };

    fetchAvailableStock();
  }, [filter]);

  const columns = [
    { key: "item_name", label: "Item" },
    { key: "item_code", label: "Code", mono: true },
    { key: "category_name", label: "Category" },
    { key: "available_quantity", label: "Quantity", align: "right" },
    { key: "unit_name", label: "Unit" },
    {
      key: "unit_cost",
      label: "Unit Cost",
      align: "right",
      render: (row) => `ETB ${formatCompactNumber(row.unit_cost, { decimals: 2 })}`,
    },
    {
      key: "stock_value",
      label: "Stock Value",
      align: "right",
      render: (row) => `ETB ${formatCompactNumber(row.stock_value, { decimals: 2 })}`,
    },
  ];

  return (
    <div className="stk-av-container">
      <div className="stk-av-header">
        <div className="stk-av-header-content">
          <h2>Available Stock Report</h2>
          <p>View the current inventory available across all categories.</p>
        </div>

        <div className="ita-stock-remote-filters">
          <CategoryDropDown filter={filter} setFilter={setFilter} />
          <VatDropDown filter={filter} setFilter={setFilter} />
        </div>
      </div>

      <StockSearchFilters term={search} onTermChange={setSearch} availability={availability} onAvailabilityChange={setAvailability} />
      <div className="stk-av-kpi-grid">
        <KpiCard label="Total Items" value={search || availability !== "all" ? visibleRows.length : total_items} />
        <KpiCard label="Available Records" value={visibleRows.length} />
        <KpiCard
          label="Total Stock Value"
          value={`ETB ${formatCompactNumber(search || availability !== "all" ? visibleRows.reduce((total, row) => total + Number(row.stock_value || 0), 0) : total_stock_value)}`}
        />
        <KpiCard label="Report Rows" value={visibleRows.length} />
      </div>

      <div className="stk-av-card">
        <div className="stk-av-card-header">
          <FiPackage className="stk-av-icon" />
          <p className="stk-av-title">Available Inventory</p>
        </div>

        <ReportTable columns={columns} rows={visibleRows} pagination />

        {loading && <Loader />}
      </div>
    </div>
  );
}
