const ROWS_PER_PAGE_OPTIONS = [5, 10, 25, 50];

// Helper to generate trimmed page numbers with ellipsis
const getPageNumbers = (current, total) => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  if (current <= 4) {
    return [1, 2, 3, 4, 5, "...", total];
  }

  if (current >= total - 3) {
    return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
  }

  return [1, "...", current - 1, current, current + 1, "...", total];
};

const PaginationBar = ({
  onPageChange,
  onLimitChange,
  total = 0,
  limit = 0,
  skip = 0,
  loading = false,
}) => {
  // Pagination derived calculations
  const currentPage = Math.floor(skip / limit) + 1;
  const totalPages = Math.ceil(total / limit) || 1;

  const startEntry = total === 0 ? 0 : skip + 1;
  const endEntry = Math.min(skip + limit, total);

  const pageNumbers = getPageNumbers(currentPage, totalPages);

  const handlePageClick = (page) => {
    if (page === "..." || page === currentPage) return;
    const newSkip = (page - 1) * limit;
    onPageChange?.(newSkip);
  };

  const handleLimitChange = (e) => {
    const newLimit = Number(e.target.value);
    // Reset to page 1 when changing page size
    onLimitChange?.(0, newLimit);
  };

  return (
    <div className="mp-bar">
      <span className="mp-info">
        Showing {startEntry}-{endEntry} of {total} entries
      </span>

      <div className="mp-controls">
        {/* Previous Button */}
        <button
          className="mp-btn"
          disabled={currentPage === 1 || loading}
          onClick={() => handlePageClick(currentPage - 1)}
        >
          ‹
        </button>

        {/* Trimmed Page Number List */}
        {pageNumbers.map((page, index) => (
          <button
            key={index}
            className={`mp-btn ${page === currentPage ? "active" : ""} ${page === "..." ? "dots" : ""}`}
            onClick={() => handlePageClick(page)}
            disabled={page === "..." || loading}
          >
            {page}
          </button>
        ))}

        {/* Next Button */}
        <button
          className="mp-btn"
          disabled={currentPage === totalPages || total === 0 || loading}
          onClick={() => handlePageClick(currentPage + 1)}
        >
          ›
        </button>
      </div>

      {/* Page Size Selector */}
      <select
        className="mp-size-select"
        value={limit}
        disabled={loading}
        onChange={handleLimitChange}
      >
        {ROWS_PER_PAGE_OPTIONS.map((size) => (
          <option key={size} value={size}>
            {size} / page
          </option>
        ))}
      </select>
    </div>
  );
};

export default PaginationBar;
