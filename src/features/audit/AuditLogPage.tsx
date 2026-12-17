import { AccountSectionTabs } from "../../components/layout/AccountSectionTabs";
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
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{text("operations")}</p>
          <h2>{text("auditLog")}</h2>
          <p>{text("auditLogDescription")}</p>
        </div>
      </div>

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
          <div className="table-scroll">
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
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDateForUser(entry.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</td>
                    <td>{entry.actorName}</td>
                    <td>{entry.action.replace(/_/g, " ")}</td>
                    <td>
                      <strong>{entry.entityType}</strong>
                      <small className="audit-record-id">{entry.entityId}</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
