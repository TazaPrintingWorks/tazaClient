import { useEffect, useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";

import "./MachinesFilterBar.css";
import {
  selectMetaData,
  setSearch,
  setStatusFilter,
} from "@/stateManagement/slices/machine/machinesSlice";
import { IconSearch } from "@tabler/icons-react";

const STATUSES = [
  "All",
  "active",
  "inactive",
  "maintenance",
  "retired",
  "deleted",
];

const MachinesFilterBar = () => {
  const dispatch = useDispatch();
  const { search, status } = useSelector(selectMetaData);

  // Local state for immediate input feedback
  const [localSearch, setLocalSearch] = useState(search);

  // A ref to track if the change was triggered by the user typing
  const isTyping = useRef(false);

  // 1. Sync local state only when Redux state updates from elsewhere
  useEffect(() => {
    if (!isTyping.current) {
      setLocalSearch(search);
    }
  }, [search]);

  // 2. Debounced Dispatch
  useEffect(() => {
    const handler = setTimeout(() => {
      if (isTyping.current) {
        dispatch(setSearch(localSearch));
        isTyping.current = false; // Reset typing flag after dispatch
      }
    }, 500);

    return () => clearTimeout(handler);
  }, [localSearch, dispatch]);

  const handleInputChange = (e) => {
    isTyping.current = true; // Mark that user is actively typing
    setLocalSearch(e.target.value);
  };

  const handleStatusChange = (e) => {
    const value = e.target.value;
    dispatch(setStatusFilter(value === "All" ? "" : value));
  };

  return (
    <div className="mfb-bar">
      <div className="mfb-search-wrap">
        <IconSearch size={16} className="mfb-search-icon" />
        <input
          className="mfb-search"
          placeholder="Search by machine name, code..."
          value={localSearch}
          onChange={handleInputChange}
        />
      </div>
      <div className="mfb-select-wrap">
        <select
          value={status || "All"}
          onChange={handleStatusChange}
          className="mfb-filter-select"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

export default MachinesFilterBar;
