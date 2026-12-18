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
  if (totalPages <= 1) return null;
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  return (
    <div className="pagination-row">
      <span>
        {text("pageOf")
          .replace("{page}", String(page))
          .replace("{total}", String(totalPages))}
      </span>
      <div>
        <button
          className="secondary-button"
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          <ChevronLeft size={15} />
          {text("previous")}
        </button>
        <button
          className="secondary-button"
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        >
          {text("next")}
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
