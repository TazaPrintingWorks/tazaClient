import { AccountSectionTabs } from "../../components/layout/AccountSectionTabs";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar, usePagination } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useSession } from "../../auth/SessionContext";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";
import { formatDateForUser } from "../../lib/dateFormat";

interface AuditEntry {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  createdAt: string;
  actorName: string;
}

interface AuditLogResponse {
  data: AuditEntry[];
  nextCursor: string | null;
}

export function AuditLogPage({ language }: { language: Language }) {
  const { user } = useSession();
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const auditQuery = useInfiniteQuery({
    queryKey: ["audit-log", user?.id, appliedSearch],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams();
      if (appliedSearch) params.set("search", appliedSearch);
      if (pageParam) params.set("cursor", pageParam);
      const query = params.size ? `?${params.toString()}` : "";
      return apiClient.request<AuditLogResponse>(`/audit${query}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  const entries = auditQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const { page, setPage, totalPages, pagedItems: pagedEntries } = usePagination(entries, 12, appliedSearch);
  const errorMessage = auditQuery.error instanceof ApiError
    ? auditQuery.error.message
    : auditQuery.error
      ? text("loadFailed")
      : null;

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedSearch(searchText.trim());
  }

  return (
    <div className="page-stack audit-page">
      <AccountSectionTabs language={language} />
      <PageHeader
        eyebrow={text("operations")}
        title={text("auditLog")}
        subtitle={text("auditLogDescription")}
      />

      <form className="audit-search-form" onSubmit={applySearch}>
        <label className="sr-only" htmlFor="audit-search">{text("auditSearch")}</label>
        <input
          id="audit-search"
          type="search"
          value={searchText}
          maxLength={100}
          placeholder={text("auditSearch")}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <button className="secondary-button" type="submit">{text("search")}</button>
      </form>

      {auditQuery.isPending ? (
        <section className="content-card state-message" role="status">{text("loading")}</section>
      ) : errorMessage ? (
        <section className="content-card state-message state-error" role="alert">
          <p>{errorMessage}</p>
          <button
            className="secondary-button"
            type="button"
            onClick={() => void auditQuery.refetch()}
          >
            {text("retry")}
          </button>
        </section>
      ) : entries.length === 0 ? (
        <section className="content-card state-message">{text("noAuditEntries")}</section>
      ) : (
        <section className="content-card audit-table-card">
          <div className="table-scroll desktop-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{text("auditDate")}</th>
                  <th>{text("auditActor")}</th>
                  <th>{text("auditAction")}</th>
                  <th>{text("auditRecord")}</th>
                </tr>
              </thead>
              <tbody>
                {pagedEntries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateForUser(entry.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</td>
                    <td>{entry.actorName}</td>
                    <td><StatusBadge label={entry.action.replace(/_/g, " ")} tone="slate" /></td>
                    <td>
                      <strong>{entry.entityType}</strong>
                      <small className="audit-record-id">{entry.entityId}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mobile-summary-list">
            {pagedEntries.map((entry) => (
              <article className="mobile-summary-card" key={`mobile-audit-${entry.id}`}>
                <div className="mobile-summary-top">
                  <strong>{entry.entityType}</strong>
                  <StatusBadge label={entry.action.replace(/_/g, " ")} tone="slate" />
                </div>
                <div className="mobile-summary-meta">
                  <span>{entry.actorName}</span>
                  <span>{formatDateForUser(entry.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</span>
                </div>
                <small className="audit-record-id">{entry.entityId}</small>
              </article>
            ))}
          </div>
          <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
          {auditQuery.hasNextPage && (
            <div className="audit-load-more">
              <button
                className="secondary-button"
                type="button"
                disabled={auditQuery.isFetchingNextPage}
                onClick={() => void auditQuery.fetchNextPage()}
              >
                {auditQuery.isFetchingNextPage ? text("loading") : text("loadMore")}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
