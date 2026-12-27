import { useDispatch, useSelector } from "react-redux";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import {
  setItemPage,
  setItemPerPage,
  selectStockItemsMeta,
} from "../../../../../stateManagement/slices/stockManagement/stockSlice";
import "./StockPagination.css";

const PAGE_SIZES = [5, 10, 20, 50];

const StockPagination = () => {
  const dispatch = useDispatch();
  const { total, page, itemPerPage } = useSelector(selectStockItemsMeta);

  const totalPages = Math.max(1, Math.ceil(total / itemPerPage));
  const start = total === 0 ? 0 : (page - 1) * itemPerPage + 1;
  const end = Math.min(page * itemPerPage, total);

  // No fetchStockItemsAsync dispatch here on purpose — unlike
  // MachinesPagination, page changes here only re-slice the already
  // fetched `items.all` array client-side (see selectStockItemsPage).
  // Re-fetching only happens when the actual filters change
  // (StockFilterBar's effect).

  return (
    <div className="skp-bar">
      <span className="skp-info">
        Showing {start} to {end} of {total} entries
      </span>
      <div className="skp-controls">
        <button
          className="skp-btn"
          disabled={page <= 1}
          onClick={() => dispatch(setItemPage(page - 1))}
        >
          <IconChevronLeft size={15} />
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            className={`skp-btn ${p === page ? "active" : ""}`}
            onClick={() => dispatch(setItemPage(p))}
          >
            {p}
          </button>
        ))}
        <button
          className="skp-btn"
          disabled={page >= totalPages}
          onClick={() => dispatch(setItemPage(page + 1))}
        >
          <IconChevronRight size={15} />
        </button>
      </div>
      <select
        className="skp-size-select"
        value={itemPerPage}
        onChange={(e) => dispatch(setItemPerPage(Number(e.target.value)))}
      >
        {PAGE_SIZES.map((s) => (
          <option key={s} value={s}>
            {s} / page
          </option>
        ))}
      </select>
    </div>
  );
};

export default StockPagination;
