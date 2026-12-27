import { useEffect, useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconSearch } from "@tabler/icons-react";

import "./StockFilterBar.css";
import {
  selectStockItemsMeta,
  selectStockCategories,
  setItemSearch,
  setItemCategoryFilter,
  setItemStatusFilter,
  fetchStockItemsAsync,
} from "@/stateManagement/slices/stockManagement/stockSlice";

// CONFIRMED against the backend's StockItemStatus enum — ACTIVE/INACTIVE,
// same fix as StockItemFormModal.jsx's VAT_TYPES/ITEM_STATUSES.
const STATUSES = ["All", "ACTIVE", "INACTIVE"];

const StockFilterBar = () => {
  const dispatch = useDispatch();
  const { search, categoryFilter, statusFilter } = useSelector(
    selectStockItemsMeta,
  );
  const categories = useSelector(selectStockCategories);

  // Same debounce approach as MachinesFilterBar: local state for instant
  // typing feedback, a ref to know the change came from the user (not a
  // redux update elsewhere), dispatch after 500ms of no typing.
  const [localSearch, setLocalSearch] = useState(search);
  const isTyping = useRef(false);

  useEffect(() => {
    if (!isTyping.current) {
      setLocalSearch(search);
    }
  }, [search]);

  useEffect(() => {
    const handler = setTimeout(() => {
      if (isTyping.current) {
        dispatch(setItemSearch(localSearch));
        isTyping.current = false;
      }
    }, 500);
    return () => clearTimeout(handler);
  }, [localSearch, dispatch]);

  // Item list is fetched server-side with filters as query params (see
  // fetchStockItemsAsync), so re-fetch whenever a filter actually changes
  // — same role MachinesPagination's useEffect plays for the Machine
  // table.
  useEffect(() => {
    dispatch(fetchStockItemsAsync());
  }, [search, categoryFilter, statusFilter, dispatch]);

  const handleInputChange = (e) => {
    isTyping.current = true;
    setLocalSearch(e.target.value);
  };

  const handleCategoryChange = (e) => {
    dispatch(setItemCategoryFilter(e.target.value === "All" ? "" : e.target.value));
  };

  const handleStatusChange = (e) => {
    dispatch(setItemStatusFilter(e.target.value === "All" ? "" : e.target.value));
  };

  return (
    <div className="skfb-bar">
      <div className="skfb-search-wrap">
        <IconSearch size={16} className="skfb-search-icon" />
        <input
          className="skfb-search"
          placeholder="Search by item name, code..."
          value={localSearch}
          onChange={handleInputChange}
        />
      </div>
      <div className="skfb-select-wrap">
        <select
          value={categoryFilter || "All"}
          onChange={handleCategoryChange}
          className="skfb-filter-select"
        >
          <option value="All">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <div className="skfb-select-wrap">
        <select
          value={statusFilter || "All"}
          onChange={handleStatusChange}
          className="skfb-filter-select"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === "All" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

export default StockFilterBar;
