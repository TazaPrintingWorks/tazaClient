import { FiClock } from "react-icons/fi";
import "./DateDropDown.css";

export default function DateDropDown({ setFilter, filter }) {
  return (
    <div className="stk-date-selector">
      <FiClock className="stk-icon" />
      <select
        value={filter.preset}
        onChange={(e) => {
          setFilter({ ...filter, preset: e.target.value });
        }}
      >
        <option value="all">All</option>
        <option value="today">Today</option>
        <option value="this_week">This Week</option>
        <option value="this_month">This Month</option>
        <option value="this_year">This Year</option>
        <option value="last_7_days">Last 7 Days</option>
        <option value="last_30_days">Last 30 Days</option>
        <option value="last_90_days">Last 90 Days</option>
      </select>
    </div>
  );
}
