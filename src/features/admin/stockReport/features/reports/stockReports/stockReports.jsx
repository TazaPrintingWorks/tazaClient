import { useEffect, useState } from "react";
import {
  FiPackage,
  FiAlertTriangle,
  FiActivity,
  FiTrendingUp,
} from "react-icons/fi";

import axiosInstance from "@/api/axiosInstance";
import ENDPOINTS from "@/constants/endpoints";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import "./stockReports.css";
import KpiCard from "../../components/kpiCard/KpiCard";
import ReportTable from "../../components/reportTable/ReportTable";
import Loader from "@/component/Loader/Loader";
import { formatCompactNumber } from "@/utils/formatCompactNumber";

const emptyDashboard = {
  cards: {
    total_stock_value: 0,
    available_items: 0,
    low_stock_items: 0,
    out_of_stock_items: 0,
    today_stock_in: 0,
    today_stock_out: 0,
  },
  low_stock_alert: [],
  recent_movement: [],
  most_used_items: [],
  items_recent_requiring_reorder: [],
};

const COLORS = ["#2563eb", "#f59e0b", "#ef4444"];

export default function InventoryDashboard() {
  const [dashboard, setDashboard] = useState(emptyDashboard);
  const [loading, setLoading] = useState(false);

  const {
    cards,
    low_stock_alert,
    recent_movement,
    most_used_items,
    items_recent_requiring_reorder,
  } = dashboard;

  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);

      try {
        const response = await axiosInstance.get(
          ENDPOINTS.STOCK_REPORT.GET_STOCK_DASHBOARD,
        );

        if (response.status === 200) {
          setDashboard(response.data);
        }
      } catch (error) {
        console.error("Error fetching inventory dashboard:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  const stockStatusData = [
    {
      name: "Available",
      value: Number(cards.available_items),
    },
    {
      name: "Low Stock",
      value: Number(cards.low_stock_items),
    },
    {
      name: "Out Of Stock",
      value: Number(cards.out_of_stock_items),
    },
  ];

  const movementData = [
    {
      name: "Stock In",
      value: Number(cards.today_stock_in),
    },
    {
      name: "Stock Out",
      value: Number(cards.today_stock_out),
    },
  ];

  const lowStockColumns = [
    {
      key: "item_name",
      label: "Item",
    },
    {
      key: "item_code",
      label: "Code",
      mono: true,
    },
    {
      key: "category_name",
      label: "Category",
    },
    {
      key: "available_quantity",
      label: "Available",
      align: "right",
    },
    {
      key: "minimum_stock_level",
      label: "Minimum",
      align: "right",
    },
    {
      key: "unit",
      label: "Unit",
    },
  ];
  const movementColumns = [
    {
      key: "item_name",
      label: "Item",
    },
    {
      key: "movement_type",
      label: "Type",
    },
    {
      key: "quantity",
      label: "Quantity",
      align: "right",
    },
    {
      key: "unit",
      label: "Unit",
    },
    {
      key: "movement_date",
      label: "Date",
      render: (row) =>
        row.movement_date
          ? new Date(row.movement_date).toLocaleDateString()
          : "-",
    },
  ];

  const usedItemsColumns = [
    {
      key: "category_name",
      label: "Category Name",
    },
    {
      key: "item_name",
      label: "Item Name",
    },
    {
      key: "total_quantity_out",
      label: "Total Quantity Out",
      align: "right",
    },
    {
      key: "movement",
      label: "Movement",
      align: "right",
    },
    {
      key: "unit",
      label: "Unit",
      align: "right",
    },
  ];

  const reorderColumns = [
    {
      key: "item_name",
      label: "Item",
    },
    {
      key: "available_quantity",
      label: "Available",
      align: "right",
    },
    {
      key: "minimum_stock_level",
      label: "Minimum",
      align: "right",
    },
    {
      key: "shortfall",
      label: "Shortfall",
      align: "right",
    },
    {
      key: "unit",
      align: "right",
      label: "Unit",
    },
  ];

  return (
    <div className="stk-dashboard-container">
      <div className="stk-dashboard-header">
        <div>
          <h2>Inventory Dashboard</h2>

          <p>Monitor inventory status, movements and reorder requirements.</p>
        </div>
      </div>

      <div className="stk-dashboard-kpi-grid">
        <KpiCard
          label="Stock Value"
          value={formatCompactNumber(cards.total_stock_value)}
        />

        <KpiCard label="Available Items" value={formatCompactNumber(cards.available_items)} />

        <KpiCard label="Low Stock" value={formatCompactNumber(cards.low_stock_items)} />

        <KpiCard label="Out Of Stock" value={formatCompactNumber(cards.out_of_stock_items)} />

        <KpiCard label="Today's Stock In" value={formatCompactNumber(cards.today_stock_in)} />

        <KpiCard label="Today's Stock Out" value={formatCompactNumber(cards.today_stock_out)} />
      </div>

      <div className="stk-dashboard-chart-grid">
        <DashboardCard icon={<FiPackage />} title="Stock Status">
          <StockPieChart data={stockStatusData} />
        </DashboardCard>

        <DashboardCard icon={<FiActivity />} title="Today's Movement">
          <StockPieChart data={movementData} />
        </DashboardCard>
      </div>

      <DashboardCard icon={<FiAlertTriangle />} title="Low Stock Alert">
        <ReportTable columns={lowStockColumns} rows={low_stock_alert} />
      </DashboardCard>

      <DashboardCard icon={<FiActivity />} title="Recent Movement">
        <ReportTable columns={movementColumns} rows={recent_movement} />
      </DashboardCard>

      <DashboardCard icon={<FiTrendingUp />} title="Most Used Items">
        <ReportTable columns={usedItemsColumns} rows={most_used_items} />
      </DashboardCard>

      <DashboardCard icon={<FiAlertTriangle />} title="Items Requiring Reorder">
        <ReportTable
          columns={reorderColumns}
          rows={items_recent_requiring_reorder}
        />
      </DashboardCard>

      {loading && <Loader />}
    </div>
  );
}

function DashboardCard({ icon, title, children }) {
  return (
    <div className="stk-dashboard-card">
      <div className="stk-dashboard-card-header">
        <span className="stk-dashboard-icon">{icon}</span>

        <p className="stk-dashboard-title">{title}</p>
      </div>

      {children}
    </div>
  );
}

function StockPieChart({ data }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  if (!total) {
    return <div className="stk-empty-chart">No data available</div>;
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={90}
          paddingAngle={3}
          label
        >
          {data.map((_, index) => (
            <Cell key={index} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>

        <Tooltip />

        <Legend />
      </PieChart>
    </ResponsiveContainer>
  );
}
