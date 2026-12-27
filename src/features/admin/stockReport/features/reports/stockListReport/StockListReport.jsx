import { useToast } from "@/hooks/useToast";
import StockSearchFilters, { applyStockSearch } from "../../components/stockSearchFilters/StockSearchFilters";
import { useEffect, useMemo, useState } from "react";
import KpiCard from "../../components/kpiCard/KpiCard";
import ReportTable from "../../components/reportTable/ReportTable";
import CategoryDropDown from "../../components/categoryDropDown/CategoryDropDown";
import VatDropDown from "../../components/vatDropDown/VatDropDown";
import { buildQuery } from "@/utils/queryBuilder";
import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";
import Loader from "@/component/Loader/Loader";
import { formatCompactNumber } from "@/utils/formatCompactNumber";
import "./StockListReport.css";

export default function StockListReport() {
  const emptyReport = { rows: [], total_stock_value: 0, total_items: 0 };
  const [report, setReport] = useState(emptyReport);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [availability, setAvailability] = useState("all");
  const [filter, setFilter] = useState({
    status: "",
    preset: "",
    category_id: "all",
    vat_type: "all",
  });

  useEffect(() => {
    const fetchInventory = async (filter) => {
      setLoading(true);
      const query = buildQuery(filter);
      try {
        const res = await axiosInstance.get(
          ENDPOINTS.STOCK_REPORT.GET_INVENTORY_REPORT(query),
        );
        if (res.status === 200) setReport(res.data);
      } catch (error) {
        showToast("error", error.response?.data?.detail || "Unable to load stock list. Please check your connection.");
      } finally {
        setLoading(false);
      }
    };
    fetchInventory(filter);
  }, [filter]);

  const rows = Array.isArray(report.rows) ? report.rows : [];
  const visibleRows = useMemo(() => applyStockSearch(rows, search, availability), [rows, search, availability]);

  const columns = [
    { key: "item_name", label: "Item" },
    { key: "item_code", label: "Code", mono: true },
    { key: "category_name", label: "Category" },
    { key: "available_quantity", label: "Qty on hand", align: "right" },
    { key: "minimum_stock_level", label: "Min Level", align: "right" },
    {
      key: "unit_cost",
      label: "Unit Cost",
      align: "right",
      render: (r) => `ETB ${formatCompactNumber(r.unit_cost)}`,
    },
    {
      key: "stock_value",
      label: "Total Value",
      align: "right",
      render: (r) => `ETB ${formatCompactNumber(r.stock_value)}`,
    },
  ];

  return (
    <div className="stk-inv-container">
      <div className="stk-inv-header">
        <div className="stk-inv-header-content">
          <h2>Stock List Report</h2>
          <p>Comprehensive list of stock items, values, and status.</p>
        </div>
        <div className="ita-stock-remote-filters">
          <CategoryDropDown setFilter={setFilter} filter={filter} />
          <VatDropDown setFilter={setFilter} filter={filter} />
        </div>
      </div>

      <StockSearchFilters term={search} onTermChange={setSearch} availability={availability} onAvailabilityChange={setAvailability} allowOut />
      <div className="stk-inv-kpi-grid">
        <KpiCard
          label="Total stock value"
          value={`ETB ${formatCompactNumber(visibleRows.reduce((total, row) => total + Number(row.stock_value || 0), 0))}`}
        />
        <KpiCard label="Total items in list" value={visibleRows.length} />
        <KpiCard label="Low stock items" value={visibleRows.filter((row) => Number(row.available_quantity) > 0 && Number(row.available_quantity) <= Number(row.minimum_stock_level)).length} />
        <KpiCard label="Currency" value="ETB" />
      </div>

      <ReportTable columns={columns} rows={visibleRows} pagination />

      {loading && <Loader />}
    </div>
  );
}
