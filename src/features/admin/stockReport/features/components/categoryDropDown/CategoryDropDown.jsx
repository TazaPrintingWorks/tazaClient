import { selectStockCategories } from "@/stateManagement/stockReport/stockReportSlice";
import { FiClock } from "react-icons/fi";
import { useSelector } from "react-redux";

export default function CategoryDropDown({ setFilter, filter }) {
  const categories = useSelector(selectStockCategories);
  return (
    <div className="stk-date-selector">
      <FiClock className="stk-icon" />
      {/* Styles form DateDropDown.css file */}
      <select
        value={filter.category_id}
        onChange={(e) => {
          setFilter((prev) => ({ ...prev, category_id: e.target.value }));
        }}
      >
        <option value="all">All Categories</option>
        {categories?.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
    </div>
  );
}
