import { FiSearch, FiX } from "react-icons/fi";
import "./StockSearchFilters.css";

/** Shared filters for snapshot reports; availability is computed from the rows returned by the API. */
// eslint-disable-next-line react-refresh/only-export-components
export function applyStockSearch(rows, term, availability) {
  const needle = String(term || "").trim().toLocaleLowerCase();
  return (Array.isArray(rows) ? rows : []).filter((row) => {
    const found = !needle || [row.item_name, row.item_code, row.category_name, row.unit_name, row.unit]
      .some((value) => String(value ?? "").toLocaleLowerCase().includes(needle));
    const qty = Number(row.available_quantity || 0);
    const min = Number(row.minimum_stock_level || 0);
    const stockMatches = availability === "out" ? qty <= 0
      : availability === "low" ? qty > 0 && qty <= min
      : availability === "available" ? qty > 0 : true;
    return found && stockMatches;
  });
}

export default function StockSearchFilters({ term, onTermChange, availability, onAvailabilityChange, allowOut = false }) {
  return <div className="ita-stock-search-filters" role="search" aria-label="Filter stock report">
    <label className="ita-stock-search-input">
      <FiSearch aria-hidden="true" />
      <input type="search" value={term} onChange={(e) => onTermChange(e.target.value)}
        placeholder="Search name, code, category..." aria-label="Search stock by name, code or category" />
      {term && <button type="button" onClick={() => onTermChange("")} aria-label="Clear stock search"><FiX /></button>}
    </label>
    <label className="ita-stock-availability">
      <span>Availability</span>
      <select value={availability} onChange={(e) => onAvailabilityChange(e.target.value)} aria-label="Filter stock availability">
        <option value="all">All stock</option>
        <option value="available">In stock</option>
        <option value="low">Low stock</option>
        {allowOut && <option value="out">Out of stock</option>}
      </select>
    </label>
  </div>;
}
