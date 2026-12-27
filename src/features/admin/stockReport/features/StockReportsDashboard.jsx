import ReportExportToolbar from "../../finance/ReportExportToolbar";
import { useState } from "react";
import ReportTabs from "./components/tabs/ReportTabs";
import InventoryReport from "./reports/stockListReport/StockListReport";
import MovementsReport from "./reports/movementsReport/MovementsReport";
import ValuationReport from "./reports/valuationReport/ValuationReport";
import LowStockReport from "./reports/lowStockReport/LowStockReport";
import AvailableStockReport from "./reports/availableStockReport/AvailableStockReport";
import InventoryDashboard from "./reports/stockReports/stockReports";
import PageHeader from "@/component/pageHeader/PageHeader";
import "./StockReportsDashboard.css";

const REPORTS_BY_TAB = {
  dashboard: InventoryDashboard,
  "stock-list": InventoryReport,
  movements: MovementsReport,
  valuation: ValuationReport,
  "low-stock": LowStockReport,
  "available-stock": AvailableStockReport,
};

export default function StockReportsDashboard() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const ActiveReport = REPORTS_BY_TAB[activeTab];

  return (
    <div
      style={{
        display: "flex",
        gap: 10,
        flexDirection: "column",
      }}
    >
      <PageHeader
        title="Stock Report"
        breadcrumbs={[
          { label: "Report", href: "/reports/stock" },
          { label: "Stock", href: "/reports/stock" },
        ]}
      />
      <ReportExportToolbar domain="stock" />
      <div className="stock-reports-container">
        <div className="report-content-wrapper">
          <ReportTabs activeTab={activeTab} onChange={setActiveTab} />
          <ActiveReport />
        </div>
      </div>
    </div>
  );
}
