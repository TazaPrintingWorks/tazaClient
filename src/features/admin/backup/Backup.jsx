import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconCalendarEvent, IconDatabaseExport, IconEyeCheck, IconTrash } from "@tabler/icons-react";
import BackupTable from "./components/BackupTable";
import SecurityGauntletModal from "./components/SecurityGauntletModal";
import ZipPasswordRevealModal from "./components/ZipPasswordRevealModal";
import { useToast } from "@/hooks/useToast";
import { getApiErrorMessage } from "@/utils/phoneInput";
import {
  fetchBackupHistoryAsync,
  selectBackupData,
  selectBackupError,
  selectBackupLoading,
} from "@/stateManagement/backup/backupSlice";
import {
  createBackup,
  getBackupCapabilities,
  downloadBackup,
  requestBackupOtp,
  restoreBackup,
  prepareFullReset,
  executeFullReset,
  previewSelectiveClear,
  executeSelectiveClear,
} from "@/stateManagement/backup/backupService";
import "./Backup.css";
import Loader from "@/component/Loader/Loader";
import useInitialPageLoader from "@/hooks/useInitialPageLoader";

const DEFAULT_ENTITIES = [
  { key: "jobs", label: "Jobs & Job History" },
  { key: "payments", label: "Payments & Pricing" },
  { key: "expenses", label: "Expenses" },
  { key: "stock_movements", label: "Stock Movements & Adjustments" },
  { key: "audit_logs", label: "Audit Logs" },
  { key: "customers", label: "Customers (without retained jobs)" },
];

const isoDaysAgo = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

export default function Backup() {
  const dispatch = useDispatch();
  const { operations, total, skip, limit = 10 } = useSelector(selectBackupData);
  const loading = useSelector(selectBackupLoading);
  const pagePreloading = useInitialPageLoader();
  const error = useSelector(selectBackupError);
  const { showToast } = useToast();

  const [clearCapability, setClearCapability] = useState({
    can_clear_all: false,
    can_selective_clear: false,
    clear_all_enabled: false,
    selective_entities: DEFAULT_ENTITIES,
  });
  const [activeAction, setActiveAction] = useState(null);
  const [zipPasswordToShow, setZipPasswordToShow] = useState(null);
  const [preparedReset, setPreparedReset] = useState(null);
  const [resetArchiveSaved, setResetArchiveSaved] = useState(false);
  const [resetArchiveDownloadStarted, setResetArchiveDownloadStarted] = useState(false);

  // Selective time-framed clear state
  const [rangePreset, setRangePreset] = useState("90d");
  const [startDate, setStartDate] = useState("2020-01-01");
  const [endDate, setEndDate] = useState(() => isoDaysAgo(90));
  const [selectedEntities, setSelectedEntities] = useState(["jobs", "payments", "expenses"]);
  const [autoBackupBeforeClear, setAutoBackupBeforeClear] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewResult, setPreviewResult] = useState(null);

  const loadHistory = useCallback(
    (nextSkip = skip) => {
      dispatch(fetchBackupHistoryAsync({ skip: nextSkip, limit }));
    },
    [dispatch, skip, limit],
  );

  useEffect(() => {
    loadHistory(0);
    getBackupCapabilities().then((caps) => {
      setClearCapability((prev) => ({ ...prev, ...caps }));
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyPreset = (preset) => {
    setRangePreset(preset);
    setPreviewResult(null);
    if (preset === "30d") {
      setStartDate("2020-01-01");
      setEndDate(isoDaysAgo(30));
    } else if (preset === "90d") {
      setStartDate("2020-01-01");
      setEndDate(isoDaysAgo(90));
    } else if (preset === "365d") {
      setStartDate("2020-01-01");
      setEndDate(isoDaysAgo(365));
    } else if (preset === "all") {
      setStartDate("2000-01-01");
      setEndDate(new Date().toISOString().slice(0, 10));
    }
  };

  const toggleEntity = (key) => {
    setPreviewResult(null);
    setSelectedEntities((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handlePreviewSelective = async () => {
    if (!startDate || !endDate || startDate > endDate) {
      showToast("error", "Please select a valid Start Date and End Date.");
      return;
    }
    if (!selectedEntities.length) {
      showToast("error", "Select at least one data module to preview.");
      return;
    }
    setPreviewLoading(true);
    try {
      const data = await previewSelectiveClear({
        start_date: startDate,
        end_date: endDate,
        entities: selectedEntities,
      });
      setPreviewResult(data);
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Failed to generate dry-run preview."));
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleClearSelectedClick = async () => {
    if (!startDate || !endDate || startDate > endDate) {
      showToast("error", "Please select a valid Start Date and End Date.");
      return;
    }
    if (!selectedEntities.length) {
      showToast("error", "Select at least one data module to clear.");
      return;
    }
    if (previewResult) {
      if (previewResult.total_to_delete === 0) {
        showToast("info", "No matching records found in the selected range and modules.");
        return;
      }
      setActiveAction("selective_clear");
      return;
    }
    setPreviewLoading(true);
    try {
      const data = await previewSelectiveClear({
        start_date: startDate,
        end_date: endDate,
        entities: selectedEntities,
      });
      setPreviewResult(data);
      if (data.total_to_delete > 0) {
        setActiveAction("selective_clear");
      } else {
        showToast("info", "No matching records found in the selected range and modules.");
      }
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Failed to preview selected data."));
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSelectiveClearSubmit = async ({ password, otp, confirmation }) => {
    const result = await executeSelectiveClear({
      password,
      otp,
      start_date: startDate,
      end_date: endDate,
      entities: selectedEntities,
      create_backup: autoBackupBeforeClear,
      confirmation,
    });
    setActiveAction(null);
    setPreviewResult(null);
    if (result?.backup?.zip_password) {
      setZipPasswordToShow(result.backup.zip_password);
    }
    showToast("success", result?.message || "Selected data cleared safely.");
    loadHistory(0);
  };

  const handleBackupSubmit = async ({ password, otp, start_date, end_date }) => {
    const mode = activeAction;
    const result = await createBackup({ mode, password, otp, start_date, end_date });
    setActiveAction(null);
    setZipPasswordToShow(result.zip_password);
    showToast(
      "success",
      "Backup archive created. Verify its contents and restore procedure before using it for disaster recovery.",
    );
    loadHistory(0);
  };

  const handleResetPrepare = async ({ password, otp }) => {
    const result = await prepareFullReset({ password, otp });
    setActiveAction(null);
    setPreparedReset(result);
    setResetArchiveSaved(false);
    setResetArchiveDownloadStarted(false);
    setZipPasswordToShow(result.zip_password);
    showToast(
      "success",
      "Backup restored and verified against the independent test database. Download the archive before final clearing.",
    );
    loadHistory(0);
  };

  const handleResetExecute = async ({ password, otp, confirmation }) => {
    const result = await executeFullReset({
      password,
      otp,
      confirmation,
      backupId: preparedReset.backup_id,
    });
    setActiveAction(null);
    setPreparedReset(null);
    setResetArchiveSaved(false);
    showToast(
      result.asset_cleanup_failures ? "error" : "success",
      result.message || "Business records cleared. The Super Admin and essential configuration remain.",
    );
    loadHistory(0);
  };

  const handleRestoreSubmit = async ({ password, otp, extraField }) => {
    await restoreBackup(activeAction.restoreId, { password, otp, zipPassword: extraField });
    setActiveAction(null);
    showToast("success", "Restore completed successfully.");
    loadHistory(0);
  };

  const handleDownload = (op) => {
    downloadBackup(op.id, `${op.id}.zip`).catch((err) =>
      showToast("error", getApiErrorMessage(err, "Download failed.")),
    );
    loadHistory(skip);
  };

  const isRestore = activeAction && typeof activeAction === "object";
  const entityOptions = clearCapability.selective_entities?.length
    ? clearCapability.selective_entities
    : DEFAULT_ENTITIES;

  return (
    <div className="bkp-page page-loader-host">
      {(pagePreloading || loading) && <Loader />}
      <header className="bkp-page__header">
        <div>
          <h1>Backup, Restore &amp; Clear Data</h1>
          <p>Protect business data, preview time-framed cleanups, and manage encrypted backups.</p>
        </div>
        <div className="bkp-page__actions">
          <button
            type="button"
            className="bkp-btn bkp-btn--primary"
            onClick={() => setActiveAction("backup_only")}
          >
            <IconDatabaseExport size={18} />
            Create Backup
          </button>
          {clearCapability.can_clear_all && (
            <button
              type="button"
              className="bkp-btn bkp-btn--danger"
              onClick={() => setActiveAction("backup_and_clear_all")}
            >
              <IconTrash size={18} />
              Backup and Clear All Data
            </button>
          )}
        </div>
      </header>

      {error && <div className="bkp-alert">{error}</div>}

      {/* Time-Framed & Selective Data Clear Card */}
      <section className="bkp-selective-card" aria-label="Time-framed selective data clear">
        <div className="bkp-selective-head">
          <div>
            <h2>
              <IconCalendarEvent size={18} /> Time-Framed &amp; Selective Data Clear
            </h2>
            <p>
              Delete only selected modules inside the chosen date range. All records outside the date range and unselected modules are strictly preserved.
            </p>
          </div>
          <div className="bkp-preset-pills">
            {[
              { id: "30d", label: "Older than 30 days" },
              { id: "90d", label: "Older than 90 days" },
              { id: "365d", label: "Older than 365 days" },
              { id: "all", label: "All Dates (Clear All)" },
              { id: "custom", label: "Custom Range" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                className={`bkp-preset-pill ${rangePreset === p.id ? "active" : ""}`}
                onClick={() => applyPreset(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bkp-selective-grid">
          <div className="bkp-selective-dates">
            <label className="idme-modal-field">
              <span>Start Date (inclusive)</span>
              <input
                type="date"
                className="idme-modal-input"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => {
                  setRangePreset("custom");
                  setStartDate(e.target.value);
                  setPreviewResult(null);
                }}
              />
            </label>
            <label className="idme-modal-field">
              <span>End Date (inclusive)</span>
              <input
                type="date"
                className="idme-modal-input"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => {
                  setRangePreset("custom");
                  setEndDate(e.target.value);
                  setPreviewResult(null);
                }}
              />
            </label>
            <label className="bkp-auto-backup-check">
              <input
                type="checkbox"
                checked={autoBackupBeforeClear}
                onChange={(e) => setAutoBackupBeforeClear(e.target.checked)}
              />
              <span>Create automatic encrypted backup snapshot before clearing (recommended)</span>
            </label>
          </div>

          <div className="bkp-entity-checklist">
            <div className="bkp-entity-checklist__head">
              <strong>Select Data Modules to Clear</strong>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewResult(null);
                    setSelectedEntities(entityOptions.map((e) => e.key));
                  }}
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewResult(null);
                    setSelectedEntities([]);
                  }}
                >
                  Clear All
                </button>
              </div>
            </div>
            <div className="bkp-entity-grid">
              {entityOptions.map((entity) => (
                <label key={entity.key} className="bkp-entity-item">
                  <input
                    type="checkbox"
                    checked={selectedEntities.includes(entity.key)}
                    onChange={() => toggleEntity(entity.key)}
                  />
                  <span>{entity.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="bkp-selective-actions">
          <button
            type="button"
            className="bkp-btn bkp-btn--secondary"
            disabled={previewLoading || !selectedEntities.length}
            onClick={handlePreviewSelective}
          >
            <IconEyeCheck size={17} />
            {previewLoading ? "Calculating preview..." : "Preview Impact (Dry Run)"}
          </button>
          <button
            type="button"
            className="bkp-btn bkp-btn--danger"
            disabled={
              previewLoading ||
              !selectedEntities.length ||
              !startDate ||
              !endDate ||
              startDate > endDate
            }
            onClick={handleClearSelectedClick}
          >
            <IconTrash size={17} />
            {rangePreset === "all" && selectedEntities.length === entityOptions.length
              ? "Clear All Data"
              : "Clear Selected Data"}
          </button>
        </div>

        {previewResult && (
          <div className="bkp-preview-panel">
            <div className="bkp-preview-summary">
              <span>
                Range: <strong>{previewResult.start_date}</strong> to{" "}
                <strong>{previewResult.end_date}</strong>
              </span>
              <span>
                Will Delete: <strong className="bkp-count-del">{previewResult.total_to_delete}</strong>
              </span>
              <span>
                Will Preserve: <strong className="bkp-count-keep">{previewResult.total_to_preserve}</strong>
              </span>
            </div>
            <div className="bkp-preview-table-wrap">
              <table className="bkp-preview-table">
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>Selected</th>
                    <th>Total Records</th>
                    <th>Will Delete</th>
                    <th>Will Preserve</th>
                  </tr>
                </thead>
                <tbody>
                  {(previewResult.summary || []).map((row) => (
                    <tr key={row.key}>
                      <td>{row.label}</td>
                      <td>{row.selected ? "Yes" : "Preserved"}</td>
                      <td>{row.total}</td>
                      <td className={row.to_delete > 0 ? "bkp-count-del" : ""}>{row.to_delete}</td>
                      <td className="bkp-count-keep">{row.to_preserve}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {previewResult.dependency_notes?.length > 0 && (
              <ul className="bkp-preview-notes">
                {previewResult.dependency_notes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {preparedReset && (
        <section className="bkp-reset-ready" role="region" aria-label="Verified backup ready for download">
          <h2>Verified backup ready — deletion has not started</h2>
          <p>
            Independent PostgreSQL restore test passed. Save both the encrypted archive and the one-time backup password in a secure place.
          </p>
          <div className="bkp-reset-ready__actions">
            <button
              type="button"
              className="bkp-btn bkp-btn--primary"
              onClick={async () => {
                try {
                  await downloadBackup(preparedReset.backup_id, `${preparedReset.backup_id}.itabak`);
                  setResetArchiveDownloadStarted(true);
                  showToast("success", "Backup download requested. Confirm the file is saved before continuing.");
                } catch (e) {
                  showToast("error", getApiErrorMessage(e, "Failed to download backup."));
                }
              }}
            >
              Download verified backup
            </button>
            <label>
              <input
                type="checkbox"
                checked={resetArchiveSaved}
                disabled={!resetArchiveDownloadStarted}
                onChange={(e) => setResetArchiveSaved(e.target.checked)}
              />{" "}
              I have saved the backup file and encryption password outside this server.
            </label>
            <button
              type="button"
              className="bkp-btn bkp-btn--danger"
              disabled={!resetArchiveSaved || !resetArchiveDownloadStarted}
              onClick={() => setActiveAction("execute_clear_all")}
            >
              Final confirmation to clear business data
            </button>
          </div>
          <small>
            Prepared backups expire for clearing after 30 minutes. If any data changes, the backend rejects clearing and requires a new backup.
          </small>
        </section>
      )}

      <BackupTable
        operations={operations}
        loading={loading}
        onDownload={handleDownload}
        onRestore={(op) => setActiveAction({ restoreId: op.id })}
        canDownloadFullReset={clearCapability.can_clear_all}
      />

      {total > limit && (
        <div className="bkp-pagination">
          <button
            type="button"
            disabled={skip === 0}
            onClick={() => loadHistory(Math.max(0, skip - limit))}
          >
            Previous
          </button>
          <span>
            {skip + 1}-{Math.min(skip + limit, total)} of {total}
          </span>
          <button
            type="button"
            disabled={skip + limit >= total}
            onClick={() => loadHistory(skip + limit)}
          >
            Next
          </button>
        </div>
      )}

      {activeAction === "backup_only" && (
        <SecurityGauntletModal
          title="Create a system backup"
          warningDescription="This exports the system's currently configured backup tables. Verify coverage and restore integrity before relying on it. Confirm your password, then the email OTP."
          danger={false}
          onRequestOtp={requestBackupOtp}
          onSubmit={handleBackupSubmit}
          onClose={() => setActiveAction(null)}
        />
      )}

      {activeAction === "selective_clear" && previewResult && (
        <SecurityGauntletModal
          title="Confirm selective time-framed data clear"
          warningDescription={`You are about to permanently delete ${previewResult.total_to_delete} record(s) between ${startDate} and ${endDate} across [${selectedEntities.join(", ")}]. ${autoBackupBeforeClear ? "An automatic encrypted backup snapshot will be created before deletion." : "No pre-clear backup will be created."} Records outside this range and unselected modules will be preserved.`}
          danger
          otpAction="selective_clear"
          confirmationPhrase="CLEAR SELECTED DATA"
          onRequestOtp={requestBackupOtp}
          onSubmit={handleSelectiveClearSubmit}
          onClose={() => setActiveAction(null)}
        />
      )}

      {activeAction === "backup_and_clear_all" && (
        <SecurityGauntletModal
          title="Create and verify a full backup before clearing"
          warningDescription="All business records from every date will be eligible for deletion. First we will create an encrypted archive and test an actual PostgreSQL restore in a separate disposable database. No data is deleted in this step."
          danger
          otpAction="backup_and_clear_all"
          blockedReason={!clearCapability.clear_all_enabled ? clearCapability.reason : ""}
          onRequestOtp={requestBackupOtp}
          onSubmit={handleResetPrepare}
          onClose={() => setActiveAction(null)}
        />
      )}

      {activeAction === "execute_clear_all" && preparedReset && (
        <SecurityGauntletModal
          title="Final confirmation: permanently clear all business records"
          warningDescription="This action clears all business records regardless of date, but preserves the designated Super Admin, essential permissions, migration history, backup history, and audit trail."
          danger
          otpAction="backup_and_clear_all"
          confirmationPhrase="CLEAR ALL BUSINESS DATA"
          onRequestOtp={requestBackupOtp}
          onSubmit={handleResetExecute}
          onClose={() => setActiveAction(null)}
        />
      )}

      {isRestore && (
        <SecurityGauntletModal
          title="Restore from this backup"
          warningDescription="This will overwrite all current business data with the contents of this backup. Staff accounts and the audit log are not affected. This cannot be undone."
          danger
          extraFieldLabel="Backup password"
          onRequestOtp={requestBackupOtp}
          onSubmit={handleRestoreSubmit}
          onClose={() => setActiveAction(null)}
        />
      )}

      {zipPasswordToShow && (
        <ZipPasswordRevealModal
          zipPassword={zipPasswordToShow}
          onClose={() => setZipPasswordToShow(null)}
        />
      )}
    </div>
  );
}
