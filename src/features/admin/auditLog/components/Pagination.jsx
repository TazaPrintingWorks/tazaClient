import { FiChevronLeft, FiChevronRight } from "react-icons/fi";

const LIMIT_OPTIONS = [5, 10, 25, 50, 100];

export default function Pagination({
  skip,
  limit,
  total,
  onPageChange,
  onLimitChange,
}) {
  const currentPage = Math.floor(skip / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const rangeStart = total === 0 ? 0 : skip + 1;
  const rangeEnd = Math.min(skip + limit, total);

  const canGoPrev = skip > 0;
  const canGoNext = skip + limit < total;

  return (
    <div className="al-pagination">
      <div className="al-pagination__summary">
        Showing <strong>{rangeStart}</strong>–<strong>{rangeEnd}</strong> of{" "}
        <strong>{total}</strong>
      </div>

      <div className="al-pagination__controls">
        <label className="al-pagination__limit">
          Rows per page
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
          >
            {LIMIT_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="al-pagination__btn"
          onClick={() => onPageChange(Math.max(0, skip - limit))}
          disabled={!canGoPrev}
          aria-label="Previous page"
        >
          <FiChevronLeft />
        </button>

        <span className="al-pagination__page">
          Page {currentPage} of {totalPages}
        </span>

        <button
          type="button"
          className="al-pagination__btn"
          onClick={() => onPageChange(skip + limit)}
          disabled={!canGoNext}
          aria-label="Next page"
        >
          <FiChevronRight />
        </button>
      </div>
    </div>
  );
}
