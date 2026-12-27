import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import "../stockPagination/StockPagination.css";

const PAGE_SIZES = [5, 10, 20, 50];

// Same visual component as StockPagination.jsx, minus the redux
// dependency — used by every tab that isn't the main Stock Items table
// (which has its own server-filtered, redux-backed pagination already).
const LocalPagination = ({
  page,
  itemPerPage,
  total,
  onPageChange,
  onPageSizeChange,
}) => {
  const totalPages = Math.max(1, Math.ceil(total / itemPerPage));
  const start = total === 0 ? 0 : (page - 1) * itemPerPage + 1;
  const end = Math.min(page * itemPerPage, total);

  return (
    <div className="skp-bar">
      <span className="skp-info">
        Showing {start} to {end} of {total} entries
      </span>
      <div className="skp-controls">
        <button
          className="skp-btn"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <IconChevronLeft size={15} />
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            className={`skp-btn ${p === page ? "active" : ""}`}
            onClick={() => onPageChange(p)}
          >
            {p}
          </button>
        ))}
        <button
          className="skp-btn"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <IconChevronRight size={15} />
        </button>
      </div>
      <select
        className="skp-size-select"
        value={itemPerPage}
        onChange={(e) => onPageSizeChange(Number(e.target.value))}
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

export default LocalPagination;
