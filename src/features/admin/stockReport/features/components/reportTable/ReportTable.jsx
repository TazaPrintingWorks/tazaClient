import { useMemo, useState } from "react";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import "./ReportTable.css";

export default function ReportTable({
  columns = [],
  rows = [],
  footer = null,
  pagination = false,
  pageSizeOptions = [1, 5, 10, 20, 50],
  initialPageSize = 10,
}) {
  const safeColumns = Array.isArray(columns) ? columns : [];
  const safeRows = Array.isArray(rows) ? rows : [];
  const safeFooter = Array.isArray(footer) ? footer : null;
  const [pageState, setPageState] = useState({ page: 1, len: safeRows.length });
  const [pageSize, setPageSize] = useState(initialPageSize);

  const totalPages = Math.max(1, Math.ceil(safeRows.length / pageSize));
  const rawPage = pageState.len === safeRows.length ? pageState.page : 1;
  const safePage = Math.min(rawPage, totalPages);

  const updatePage = (updater) => {
    setPageState((prev) => {
      const base = prev.len === safeRows.length ? prev.page : 1;
      const next = typeof updater === "function" ? updater(base) : updater;
      return { page: next, len: safeRows.length };
    });
  };

  const visibleRows = useMemo(() => {
    if (!pagination) return safeRows;
    const start = (safePage - 1) * pageSize;
    return safeRows.slice(start, start + pageSize);
  }, [pagination, safeRows, safePage, pageSize]);

  if (!safeColumns.length) {
    return (
      <div className="rt-container">
        <div className="rt-td" style={{ textAlign: "center", padding: 20 }}>
          No report columns configured.
        </div>
      </div>
    );
  }

  const start = safeRows.length ? (safePage - 1) * pageSize + 1 : 0;
  const end = safeRows.length ? Math.min(safePage * pageSize, safeRows.length) : 0;

  return (
    <div className="rt-container">
      <table className="rt-table">
        <thead>
          <tr className="rt-header-row">
            {safeColumns.map((col) => (
              <th
                key={col.key}
                className={`rt-th ${col.align === "right" ? "rt-text-right" : "rt-text-left"}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visibleRows.length === 0 ? (
            <tr>
              <td colSpan={safeColumns.length} style={{ textAlign: "center", padding: 20 }}>
                No data available
              </td>
            </tr>
          ) : (
            visibleRows.map((row, i) => (
              <tr
                key={row.id ?? row.sku ?? row.material ?? row.reference ?? `${safePage}-${i}`}
                className={i % 2 === 0 ? "rt-row--even" : "rt-row--odd"}
              >
                {safeColumns.map((col) => (
                  <td
                    key={col.key}
                    className={`rt-td ${col.align === "right" ? "rt-text-right" : "rt-text-left"} ${col.mono ? "rt-cell--mono" : ""}`}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
        {footer && (
          <tfoot>
            <tr className="rt-footer-row">
              {safeFooter.map((cell, i) => (
                <td
                  key={i}
                  className={`rt-footer-cell ${safeColumns[i]?.align === "right" ? "rt-text-right" : "rt-text-left"}`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>

      {pagination && (
        <div className="mp-bar">
          <span className="mp-info">
            Showing {start} to {end} of {safeRows.length} entries
          </span>

          <div className="mp-controls">
            <button
              type="button"
              className="mp-btn"
              disabled={safePage <= 1}
              onClick={() => updatePage((value) => Math.max(1, value - 1))}
              aria-label="Previous page"
            >
              <IconChevronLeft size={15} />
            </button>

            {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
              <button
                type="button"
                key={pageNumber}
                className={`mp-btn ${pageNumber === safePage ? "active" : ""}`}
                onClick={() => updatePage(pageNumber)}
              >
                {pageNumber}
              </button>
            ))}

            <button
              type="button"
              className="mp-btn"
              disabled={safePage >= totalPages}
              onClick={() => updatePage((value) => Math.min(totalPages, value + 1))}
              aria-label="Next page"
            >
              <IconChevronRight size={15} />
            </button>
          </div>

          <select
            className="mp-size-select"
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              updatePage(1);
            }}
            aria-label="Rows per page"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
