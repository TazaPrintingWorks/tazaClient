import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { translate, type Language } from "../../lib/translations";

export function usePagination<T>(items: T[], pageSize = 10, resetKey = "") {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const start = (safePage - 1) * pageSize;
  const pagedItems = items.slice(start, start + pageSize);

  return {
    page: safePage,
    setPage,
    totalPages,
    pagedItems,
  };
}

function getVisiblePageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("ellipsis");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

export function PaginationBar({
  language,
  page,
  totalPages,
  onPageChange,
}: {
  language: Language;
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages < 1) return null;
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const visiblePages = getVisiblePageNumbers(page, totalPages);

  return (
    <div className="pagination-row" role="navigation" aria-label="Pagination">
      <span>
        {text("pageOf")
          .replace("{page}", String(page))
          .replace("{total}", String(totalPages))}
      </span>
      <div className="pagination-controls">
        <button
          className="secondary-button pagination-btn"
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          <ChevronLeft size={14} aria-hidden="true" />
          <span>{text("previous")}</span>
        </button>

        <div className="pagination-numbers">
          {visiblePages.map((entry, idx) =>
            entry === "ellipsis" ? (
              <span className="pagination-ellipsis" key={`ellipsis-${idx}`}>…</span>
            ) : (
              <button
                key={entry}
                type="button"
                className={entry === page ? "pagination-page-btn active" : "pagination-page-btn"}
                aria-current={entry === page ? "page" : undefined}
                onClick={() => onPageChange(entry)}
              >
                {entry}
              </button>
            ),
          )}
        </div>

        <label className="pagination-select-wrap">
          <span className="sr-only">{text("selectPageLabel")}</span>
          <select
            aria-label={text("selectPageLabel")}
            value={page}
            disabled={totalPages <= 1}
            onChange={(event) => onPageChange(Number(event.target.value))}
          >
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => (
              <option key={p} value={p}>
                {text("selectPageLabel")} {p}
              </option>
            ))}
          </select>
        </label>

        <button
          className="secondary-button pagination-btn"
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        >
          <span>{text("next")}</span>
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
