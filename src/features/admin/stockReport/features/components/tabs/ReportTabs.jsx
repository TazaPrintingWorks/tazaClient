import {
  IconArrowRight,
  IconCalculator,
  IconHome2,
  IconList,
  IconPackage,
} from "@tabler/icons-react";
import "./ReportTabs.css";
import { CiWarning } from "react-icons/ci";

const REPORT_TABS = [
  { id: "dashboard", label: "Dashboard", icon: IconHome2 },
  { id: "stock-list", label: "Stock List", icon: IconList },
  { id: "available-stock", label: "Available Stock", icon: IconPackage },
  { id: "movements", label: "Movements", icon: IconArrowRight },
  { id: "valuation", label: "Valuation", icon: IconCalculator },
  { id: "low-stock", label: "Low Stock", icon: CiWarning },
];

export default function ReportTabs({ activeTab, onChange }) {
  return (
    <div className="tabs-container">
      {REPORT_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.id === activeTab;

        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`tab-button ${isActive ? "active" : ""}`}
          >
            <Icon
              color={tab.id.includes("low") ? "var(--error)" : undefined}
              size={16}
              strokeWidth={2}
            />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
