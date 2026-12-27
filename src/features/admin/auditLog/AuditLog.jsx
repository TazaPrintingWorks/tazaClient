import { useCallback, useState } from "react";
import { FiAlertTriangle } from "react-icons/fi";
import FilterBar from "./components/FilterBar";
import AuditLogTable from "./components/AuditLogTable";
import Pagination from "./components/Pagination";
import DetailModal from "./components/DetailModal";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchAuditLogAsync,
  selectAuditLogData,
  selectAuditLogError,
  selectAuditLogLoading,
} from "@/stateManagement/auditLog/auditLogSlice";
import "./auditLog.css";
import Loader from "@/component/Loader/Loader";
import useInitialPageLoader from "@/hooks/useInitialPageLoader";

const DEFAULT_FILTERS = {
  action: "",
  entity_type: "",
  employee_email: "",
};

export default function AuditLog() {
  const dispatch = useDispatch();
  const { logs, total, skip, limit = 10 } = useSelector(selectAuditLogData);
  const error = useSelector(selectAuditLogError);
  const loading = useSelector(selectAuditLogLoading);
  const pagePreloading = useInitialPageLoader();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedLog, setSelectedLog] = useState(null);

  const applyFilters = useCallback(
    (nextFilters) => {
      setFilters(nextFilters);
      dispatch(fetchAuditLogAsync({ ...nextFilters, skip: 0, limit }));
    },
    [dispatch, limit],
  );

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    dispatch(fetchAuditLogAsync({ ...DEFAULT_FILTERS, skip: 0, limit }));
  }, [dispatch, limit]);

  const changeLimit = useCallback(
    (nextLimit) => {
      dispatch(fetchAuditLogAsync({ ...filters, skip: 0, limit: nextLimit }));
    },
    [dispatch, filters],
  );

  const pageChange = (page) =>
    dispatch(fetchAuditLogAsync({ ...filters, skip: page, limit }));

  return (
    <div className="al-page page-loader-host">
      {(pagePreloading || loading) && <Loader />}
      <header className="al-page__header">
        <div className="al-page__heading">
          <div>
            <h1>Audit logs</h1>
            <p>Track every admin and system action across the platform.</p>
          </div>
        </div>
      </header>

      <FilterBar
        filters={filters}
        onApply={applyFilters}
        onClear={clearFilters}
        disabled={loading}
      />

      {error && (
        <div className="al-alert">
          <FiAlertTriangle />
          <span>{error}</span>
        </div>
      )}

      <AuditLogTable
        logs={logs}
        loading={loading}
        onViewDetail={setSelectedLog}
      />

      {!error && total > 0 && (
        <Pagination
          skip={skip}
          limit={limit}
          total={total}
          onPageChange={pageChange}
          onLimitChange={changeLimit}
        />
      )}

      {selectedLog && (
        <DetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
      )}
    </div>
  );
}
