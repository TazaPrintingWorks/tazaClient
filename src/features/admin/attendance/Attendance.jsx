import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  IconAlertTriangle,
  IconCheck,
  IconClockHour4,
  IconDownload,
  IconEdit,
  IconFingerprint,
  IconPlus,
  IconPrinter,
  IconSettings,
  IconTrash,
  IconUpload,
  IconUsers,
  IconX,
} from "@tabler/icons-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import attendanceService from "@/services/attendanceService";
import { fetchUsersAsync, selectUsers } from "@/stateManagement/slices/user/userSlice";
import { useToast } from "@/hooks/useToast";
import { getApiErrorMessage } from "@/utils/phoneInput";
import Loader from "@/component/Loader/Loader";
import Tooltip from "@/component/tooltip/Tooltip";
import ConfirmDangerModal from "@/component/confirmDangerModal/ConfirmDangerModal";
import LockedModal from "@/component/lockedModal/LockedModal";
import { SkeletonKpiGrid, SkeletonTable } from "@/component/skeleton/Skeleton";
import EmptyState from "@/component/emptyState/EmptyState";
import useDebounce from "@/hooks/useDebounce";
import MachineStatCard from "../machines/table/machineStatCard/MachineStatCard";
import "./Attendance.css";

const todayIso = () => new Date().toISOString().slice(0, 10);
const daysAgoIso = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

const formatTime = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

const ALL_WEEK_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export default function Attendance() {
  const dispatch = useDispatch();
  const employees = useSelector(selectUsers) || [];
  const { showToast } = useToast();

  const [tab, setTab] = useState("logs"); // logs | analytics | devices | shift
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  const [filters, setFilters] = useState({
    start_date: daysAgoIso(30),
    end_date: todayIso(),
    employee_id: "",
    role: "",
    status: "",
    search: "",
  });
  const debouncedSearch = useDebounce(filters.search, 280);

  const [summary, setSummary] = useState({
    total_employees: 0,
    present: 0,
    late: 0,
    half_day: 0,
    absent: 0,
    overtime: 0,
    total_hours: 0,
  });
  const [logs, setLogs] = useState([]);
  const [analytics, setAnalytics] = useState({ summary: {}, trend: [], employees: [] });
  const [shiftRule, setShiftRule] = useState({
    shift_name: "Standard Day Shift",
    start_time: "08:30",
    end_time: "17:30",
    grace_minutes: 15,
    half_day_hours: 4,
    overtime_threshold_hours: 8.5,
    timezone: "Africa/Addis_Ababa",
    working_days: ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
  });
  const [mappings, setMappings] = useState([]);
  const [devices, setDevices] = useState([]);
  const [deviceMeta, setDeviceMeta] = useState({
    ingest_enabled: true,
    sync_key_configured: false,
    ingest_endpoint: "/api/v1/attendance/ingest",
  });

  // Device registration / edit modal
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [deviceForm, setDeviceForm] = useState({
    name: "",
    device_sn: "",
    vendor: "GENERIC_JSON",
    location: "",
    is_active: true,
  });
  const [savingDevice, setSavingDevice] = useState(false);

  // Admin test punch simulator modal
  const [simModalOpen, setSimModalOpen] = useState(false);
  const [simForm, setSimForm] = useState({
    employee_id: "",
    direction: "IN",
    timestamp: new Date().toISOString().slice(0, 16),
    notes: "Simulated admin test punch",
  });
  const [simulating, setSimulating] = useState(false);

  // Modals
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState(null);
  const [manualForm, setManualForm] = useState({
    employee_id: "",
    attendance_date: todayIso(),
    check_in: "08:30",
    check_out: "17:30",
    status: "",
    notes: "",
  });
  const [savingManual, setSavingManual] = useState(false);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const [mappingForm, setMappingForm] = useState({
    employee_id: "",
    biometric_user_id: "",
    device_id: "default",
    auth_method: "FINGERPRINT",
  });
  const [savingMapping, setSavingMapping] = useState(false);
  const [savingShift, setSavingShift] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    if (!employees.length) {
      dispatch(fetchUsersAsync());
    }
  }, [dispatch, employees.length]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        start_date: filters.start_date,
        end_date: filters.end_date,
        ...(filters.employee_id ? { employee_id: filters.employee_id } : {}),
        ...(filters.role ? { role: filters.role } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      };
      const [sumRes, logsRes, anaRes, ruleRes, mapRes, devRes] = await Promise.all([
        attendanceService.getSummary({ date: filters.end_date }),
        attendanceService.getLogs({ ...params, limit: 100 }),
        attendanceService.getAnalytics(params),
        attendanceService.getShiftRules(),
        attendanceService.getBiometricMappings(),
        attendanceService.getDevices().catch(() => ({ items: [] })),
      ]);
      setSummary(sumRes || {});
      setLogs(logsRes?.items || []);
      setAnalytics(anaRes || { summary: {}, trend: [], employees: [] });
      if (ruleRes) {
        setShiftRule({
          ...ruleRes,
          timezone: ruleRes.timezone || "Africa/Addis_Ababa",
          working_days: Array.isArray(ruleRes.working_days)
            ? ruleRes.working_days
            : ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
        });
      }
      setMappings(mapRes?.items || []);
      setDevices(devRes?.items || []);
      if (devRes?.ingest_endpoint) {
        setDeviceMeta({
          ingest_enabled: devRes.ingest_enabled !== false,
          sync_key_configured: Boolean(devRes.sync_key_configured),
          ingest_endpoint: devRes.ingest_endpoint,
        });
      }
      setHasLoadedOnce(true);
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Failed to load attendance data."));
    } finally {
      setLoading(false);
    }
  }, [
    filters.start_date,
    filters.end_date,
    filters.employee_id,
    filters.role,
    filters.status,
    debouncedSearch,
    showToast,
  ]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadAll();
    });
    return () => {
      active = false;
    };
  }, [loadAll]);

  const openManualCreate = () => {
    setEditingLog(null);
    setManualForm({
      employee_id: employees[0]?.id || "",
      attendance_date: todayIso(),
      check_in: shiftRule.start_time || "08:30",
      check_out: shiftRule.end_time || "17:30",
      status: "",
      notes: "",
    });
    setManualModalOpen(true);
  };

  const openManualEdit = (log) => {
    setEditingLog(log);
    const toHHMM = (iso) => {
      if (!iso) return "";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return "";
      return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    };
    setManualForm({
      employee_id: log.employee_id,
      attendance_date: String(log.attendance_date).slice(0, 10),
      check_in: toHHMM(log.check_in),
      check_out: toHHMM(log.check_out),
      status: log.status || "",
      notes: log.notes || "",
    });
    setManualModalOpen(true);
  };

  const handleSaveManual = async (e) => {
    e.preventDefault();
    setSavingManual(true);
    try {
      if (editingLog) {
        await attendanceService.updateLog(editingLog.id, {
          check_in: manualForm.check_in || null,
          check_out: manualForm.check_out || null,
          status: manualForm.status || null,
          notes: manualForm.notes || null,
        });
        showToast("success", "Attendance record updated.");
      } else {
        await attendanceService.saveManual({
          employee_id: manualForm.employee_id,
          attendance_date: manualForm.attendance_date,
          check_in: manualForm.check_in || null,
          check_out: manualForm.check_out || null,
          status: manualForm.status || null,
          notes: manualForm.notes || null,
        });
        showToast("success", "Attendance record saved.");
      }
      setManualModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Could not save attendance record."));
    } finally {
      setSavingManual(false);
    }
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importFile) {
      showToast("error", "Choose a CSV or Excel (.xlsx) file to import.");
      return;
    }
    setImporting(true);
    try {
      const res = await attendanceService.importFile(importFile);
      setImportResult(res);
      showToast("success", `Imported ${res.imported} record(s), skipped ${res.skipped}.`);
      await loadAll();
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Bulk import failed."));
    } finally {
      setImporting(false);
    }
  };

  const handleSaveShiftRule = async (e) => {
    e.preventDefault();
    setSavingShift(true);
    try {
      await attendanceService.updateShiftRules(shiftRule);
      showToast("success", "Shift rules updated.");
      await loadAll();
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Failed to update shift rules."));
    } finally {
      setSavingShift(false);
    }
  };

  const handleSaveMapping = async (e) => {
    e.preventDefault();
    if (!mappingForm.employee_id || !mappingForm.biometric_user_id.trim()) {
      showToast("error", "Select an employee and enter the device Biometric User ID.");
      return;
    }
    setSavingMapping(true);
    try {
      await attendanceService.saveBiometricMapping(mappingForm);
      showToast("success", "Biometric ID mapped.");
      setMappingForm({
        employee_id: "",
        biometric_user_id: "",
        device_id: "default",
        auth_method: "FINGERPRINT",
      });
      await loadAll();
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Failed to save biometric mapping."));
    } finally {
      setSavingMapping(false);
    }
  };

  const openDeviceCreate = () => {
    setEditingDevice(null);
    setDeviceForm({
      name: "",
      device_sn: "",
      vendor: "GENERIC_JSON",
      location: "",
      is_active: true,
    });
    setDeviceModalOpen(true);
  };

  const openDeviceEdit = (dev) => {
    setEditingDevice(dev);
    setDeviceForm({
      name: dev.name || "",
      device_sn: dev.device_sn || "",
      vendor: dev.vendor || "GENERIC_JSON",
      location: dev.location || "",
      is_active: dev.is_active !== false,
    });
    setDeviceModalOpen(true);
  };

  const handleSaveDevice = async (e) => {
    e.preventDefault();
    setSavingDevice(true);
    try {
      if (editingDevice) {
        await attendanceService.updateDevice(editingDevice.id, deviceForm);
        showToast("success", "Biometric device updated.");
      } else {
        await attendanceService.createDevice(deviceForm);
        showToast("success", "Biometric device registered.");
      }
      setDeviceModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Failed to save biometric device."));
    } finally {
      setSavingDevice(false);
    }
  };

  const handleToggleDeviceActive = async (dev) => {
    try {
      await attendanceService.updateDevice(dev.id, { is_active: !dev.is_active });
      showToast("success", `${dev.name} ${dev.is_active ? "deactivated" : "activated"}.`);
      await loadAll();
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Failed to toggle device state."));
    }
  };

  const handleSimulatePunch = async (e) => {
    e.preventDefault();
    if (!simForm.employee_id) {
      showToast("error", "Select an employee to simulate a punch.");
      return;
    }
    setSimulating(true);
    try {
      const res = await attendanceService.simulatePunch({
        employee_id: simForm.employee_id,
        direction: simForm.direction,
        punchedAt: `${simForm.timestamp}:00+03:00`,
        notes: simForm.notes,
      });
      showToast("success", `Simulated ${simForm.direction} punch for ${res?.employee_name || "employee"}.`);
      setSimModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Simulation failed."));
    } finally {
      setSimulating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      if (deleteTarget.kind === "log") {
        await attendanceService.deleteLog(deleteTarget.id);
        showToast("success", "Attendance log deleted.");
      } else if (deleteTarget.kind === "device") {
        await attendanceService.deleteDevice(deleteTarget.id);
        showToast("success", "Biometric device removed.");
      } else {
        await attendanceService.deleteBiometricMapping(deleteTarget.id);
        showToast("success", "Biometric PIN mapping removed.");
      }
      setDeleteTarget(null);
      await loadAll();
    } catch (err) {
      showToast("error", getApiErrorMessage(err, "Delete failed."));
    } finally {
      setDeleteLoading(false);
    }
  };

  const flaggedEmployees = useMemo(
    () => (analytics.employees || []).filter((e) => e.flags?.length > 0),
    [analytics.employees],
  );

  const missingClockOutCount = useMemo(
    () => logs.filter((l) => l.check_in && !l.check_out && l.status !== "ABSENT").length,
    [logs],
  );

  return (
    <div className="att-page page-loader-host">
      {loading && hasLoadedOnce && <Loader />}

      <header className="att-header">
        <div>
          <h1 className="att-title">
            <IconFingerprint size={26} /> Fingerprint Attendance &amp; Analytics
          </h1>
          <p className="att-subtitle">
            Vendor-agnostic biometric ingestion, USB CSV/Excel import, shift rules, and per-employee analytics (EAT UTC+3).
          </p>
        </div>
        <div className="att-header-actions">
          <button
            type="button"
            className="att-btn att-btn--ghost"
            onClick={() => {
              setSimForm((f) => ({ ...f, employee_id: f.employee_id || employees[0]?.id || "" }));
              setSimModalOpen(true);
            }}
          >
            <IconFingerprint size={16} /> Simulate Test Punch
          </button>
          <button type="button" className="att-btn att-btn--ghost" onClick={() => setImportModalOpen(true)}>
            <IconUpload size={16} /> Import CSV / Excel
          </button>
          <button type="button" className="att-btn att-btn--primary" onClick={openManualCreate}>
            <IconPlus size={16} /> Manual Entry
          </button>
        </div>
      </header>

      {!hasLoadedOnce && loading ? (
        <SkeletonKpiGrid count={6} />
      ) : (
        <section className="att-kpi-grid">
          <MachineStatCard
            icon={IconUsers}
            count={summary.total_employees || 0}
            sublabel="Active Staff"
            color="var(--brand-indigo)"
            to="/users"
          />
          <MachineStatCard
            icon={IconCheck}
            count={summary.present || 0}
            sublabel={`Present (${filters.end_date})`}
            color="var(--success)"
            active={tab === "logs" && filters.status === "PRESENT"}
            onClick={() => {
              setTab("logs");
              setFilters((f) => ({
                ...f,
                status: f.status === "PRESENT" ? "" : "PRESENT",
              }));
            }}
          />
          <MachineStatCard
            icon={IconClockHour4}
            count={summary.late || 0}
            sublabel="Late Arrivals"
            color="#f59e0b"
            active={tab === "logs" && filters.status === "LATE"}
            onClick={() => {
              setTab("logs");
              setFilters((f) => ({
                ...f,
                status: f.status === "LATE" ? "" : "LATE",
              }));
            }}
          />
          <MachineStatCard
            icon={IconAlertTriangle}
            count={summary.absent || 0}
            sublabel="Absent"
            color="var(--error)"
            active={tab === "logs" && filters.status === "ABSENT"}
            onClick={() => {
              setTab("logs");
              setFilters((f) => ({
                ...f,
                status: f.status === "ABSENT" ? "" : "ABSENT",
              }));
            }}
          />
          <MachineStatCard
            icon={IconClockHour4}
            count={missingClockOutCount}
            sublabel="Missing Clock-Out"
            color="#f97316"
            active={tab === "logs" && !filters.status}
            onClick={() => {
              setTab("logs");
              setFilters((f) => ({ ...f, status: "" }));
            }}
          />
          <MachineStatCard
            icon={IconFingerprint}
            count={`${analytics.summary?.avg_attendance_rate_pct ?? 0}%`}
            sublabel={`Avg Rate · ${flaggedEmployees.length} Alert(s)`}
            color="#3b82f6"
            active={tab === "analytics"}
            onClick={() => setTab("analytics")}
          />
        </section>
      )}

      <nav className="att-tabs" aria-label="Attendance views">
        <button
          type="button"
          className={tab === "logs" ? "active" : ""}
          onClick={() => setTab("logs")}
        >
          Overview &amp; Daily Logs
        </button>
        <button
          type="button"
          className={tab === "analytics" ? "active" : ""}
          onClick={() => setTab("analytics")}
        >
          Analytics &amp; Reports
        </button>
        <button
          type="button"
          className={tab === "devices" ? "active" : ""}
          onClick={() => setTab("devices")}
        >
          Biometric Devices ({devices.length})
        </button>
        <button
          type="button"
          className={tab === "shift" ? "active" : ""}
          onClick={() => setTab("shift")}
        >
          Shift Rules
        </button>
      </nav>

      {/* Filter Bar for Logs & Analytics */}
      {(tab === "logs" || tab === "analytics") && (
        <section className="att-filter-bar">
          <label>
            <span>Search Employee</span>
            <input
              type="search"
              placeholder="Name or email..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            />
          </label>
          <label>
            <span>From</span>
            <input
              type="date"
              value={filters.start_date}
              onChange={(e) => setFilters((f) => ({ ...f, start_date: e.target.value }))}
            />
          </label>
          <label>
            <span>To</span>
            <input
              type="date"
              value={filters.end_date}
              onChange={(e) => setFilters((f) => ({ ...f, end_date: e.target.value }))}
            />
          </label>
          <label>
            <span>Employee</span>
            <select
              value={filters.employee_id}
              onChange={(e) => setFilters((f) => ({ ...f, employee_id: e.target.value }))}
            >
              <option value="">All Employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Role</span>
            <select
              value={filters.role}
              onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}
            >
              <option value="">All Roles</option>
              <option value="admin">Admin</option>
              <option value="assistant">Assistant</option>
              <option value="store_keeper">Store Keeper</option>
              <option value="finance">Finance</option>
            </select>
          </label>
          <label>
            <span>Status</span>
            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            >
              <option value="">All Statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="HALF_DAY">Half-Day</option>
              <option value="OVERTIME">Overtime</option>
              <option value="ABSENT">Absent</option>
            </select>
          </label>
          <div className="att-export-btns">
            <Tooltip content="Export Analytics CSV" position="top">
              <button
                type="button"
                className="att-btn att-btn--ghost"
                onClick={() => attendanceService.downloadExport({ ...filters, format: "csv" })}
              >
                <IconDownload size={15} /> CSV
              </button>
            </Tooltip>
            <Tooltip content="Export Analytics Excel (.xlsx)" position="top">
              <button
                type="button"
                className="att-btn att-btn--ghost"
                onClick={() => attendanceService.downloadExport({ ...filters, format: "xlsx" })}
              >
                <IconDownload size={15} /> Excel
              </button>
            </Tooltip>
            <Tooltip content="Print Report View" position="top">
              <button
                type="button"
                className="att-btn att-btn--ghost"
                onClick={() => window.print()}
              >
                <IconPrinter size={15} /> Print
              </button>
            </Tooltip>
          </div>
        </section>
      )}

      {/* TAB 1: LOGS */}
      {tab === "logs" && (
        <section className="att-card ita-tab-panel">
          {!hasLoadedOnce && loading ? (
            <SkeletonTable rows={6} columns={8} />
          ) : (
            <div className="att-table-wrap">
              <table className="att-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Role</th>
                    <th>Date</th>
                    <th>Check-In</th>
                    <th>Check-Out</th>
                    <th>Total Hours</th>
                    <th>Overtime</th>
                    <th>Status</th>
                    <th>Source</th>
                    <th>Notes</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td>
                        <strong>{log.employee_name}</strong>
                        <div className="att-sub-cell">{log.employee_email}</div>
                      </td>
                      <td style={{ textTransform: "capitalize" }}>{log.employee_role}</td>
                      <td>{String(log.attendance_date).slice(0, 10)}</td>
                      <td>{formatTime(log.check_in)}</td>
                      <td>{formatTime(log.check_out)}</td>
                      <td>{Number(log.total_hours || 0).toFixed(2)}h</td>
                      <td>{Number(log.overtime_hours || 0).toFixed(2)}h</td>
                      <td>
                        <span className={`att-status att-status--${String(log.status).toLowerCase()}`}>
                          {log.status}
                        </span>
                      </td>
                      <td>
                        <span className="att-source-pill">{log.source}</span>
                      </td>
                      <td>{log.notes || "-"}</td>
                      <td>
                        <div className="att-actions-row">
                          <Tooltip content="Edit / Correct Log" position="top">
                            <button
                              type="button"
                              className="att-icon-btn"
                              aria-label="Edit log"
                              onClick={() => openManualEdit(log)}
                            >
                              <IconEdit size={15} />
                            </button>
                          </Tooltip>
                          <Tooltip content="Delete Log" position="top">
                            <button
                              type="button"
                              className="att-icon-btn att-icon-btn--danger"
                              aria-label="Delete log"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: "log",
                                  id: log.id,
                                  label: `${log.employee_name} (${String(log.attendance_date).slice(0, 10)})`,
                                })
                              }
                            >
                              <IconTrash size={15} />
                            </button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!logs.length && (
                    <tr>
                      <td colSpan={11} style={{ padding: 20 }}>
                        <EmptyState
                          icon={IconFingerprint}
                          title="No attendance logs found"
                          description="Record a manual entry, simulate a test punch, import a USB CSV/Excel file, or push from a registered device."
                          actionLabel="Manual Entry"
                          onAction={openManualCreate}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: ANALYTICS */}
      {tab === "analytics" && (
        <div className="att-analytics-stack ita-tab-panel">
          <section className="att-card att-chart-card">
            <div className="att-card-head">
              <div>
                <h3>Daily Attendance Trend</h3>
                <p>
                  Period: {analytics.start_date} to {analytics.end_date} ({analytics.scheduled_days || 0} working days) · Punctuality Avg:{" "}
                  <strong>{analytics.summary?.avg_punctuality_pct ?? 0}%</strong>
                </p>
              </div>
            </div>
            <div style={{ width: "100%", height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.trend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <RechartsTooltip />
                  <Legend />
                  <Bar dataKey="present" name="Present" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="late" name="Late" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="half_day" name="Half-Day" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="absent" name="Absent" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="att-card">
            <div className="att-card-head">
              <div>
                <h3>Per-Employee Attendance Breakdown</h3>
                <p>Attendance rates, punctuality scores, average clock-in/out times, overtime, and automatic risk flags.</p>
              </div>
            </div>
            <div className="att-table-wrap">
              <table className="att-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Attendance %</th>
                    <th>Present</th>
                    <th>Late</th>
                    <th>Half-Day</th>
                    <th>Absent</th>
                    <th>Overtime</th>
                    <th>Total Hours</th>
                    <th>Avg In / Out</th>
                    <th>Punctuality %</th>
                    <th>Pattern Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {(analytics.employees || []).map((emp) => (
                    <tr key={emp.employee_id}>
                      <td>
                        <strong>{emp.name}</strong>
                        <div className="att-sub-cell">{emp.role}</div>
                      </td>
                      <td>
                        <strong style={{ color: emp.attendance_rate_pct >= 90 ? "#10b981" : emp.attendance_rate_pct >= 75 ? "#f59e0b" : "#ef4444" }}>
                          {emp.attendance_rate_pct}%
                        </strong>
                      </td>
                      <td>{emp.present_days}</td>
                      <td>{emp.late_days}</td>
                      <td>{emp.half_days}</td>
                      <td>{emp.absent_days}</td>
                      <td>{emp.overtime_hours.toFixed(1)}h</td>
                      <td>{emp.total_hours.toFixed(1)}h</td>
                      <td>
                        {emp.avg_check_in || "-"} / {emp.avg_check_out || "-"}
                      </td>
                      <td>{emp.punctuality_score_pct}%</td>
                      <td>
                        {emp.flags?.length ? (
                          <div className="att-flags-wrap">
                            {emp.flags.map((f) => (
                              <span key={f.code} className={`att-flag att-flag--${f.severity}`}>
                                {f.label}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="att-flag att-flag--ok">Healthy</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!analytics.employees?.length && (
                    <tr>
                      <td colSpan={11} className="att-empty">
                        No employee analytics available for the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: BIOMETRIC DEVICES & PIN MAPPINGS */}
      {tab === "devices" && (
        <div className="att-analytics-stack ita-tab-panel">
          <section className="att-card att-form-card">
            <div className="att-card-head">
              <div>
                <h3>
                  <IconFingerprint size={18} /> Registered Biometric Devices
                </h3>
                <p>
                  Vendor-agnostic ingestion status:{" "}
                  <strong>{deviceMeta.ingest_enabled ? "Enabled" : "Disabled"}</strong> · Sync Key:{" "}
                  <strong>{deviceMeta.sync_key_configured ? "Configured" : "Not set in .env"}</strong>
                </p>
              </div>
              <div className="att-header-actions">
                <button
                  type="button"
                  className="att-btn att-btn--ghost"
                  onClick={() => {
                    setSimForm((f) => ({ ...f, employee_id: f.employee_id || employees[0]?.id || "" }));
                    setSimModalOpen(true);
                  }}
                >
                  <IconFingerprint size={16} /> Simulate Test Punch
                </button>
                <button type="button" className="att-btn att-btn--primary" onClick={openDeviceCreate}>
                  <IconPlus size={16} /> Register Device
                </button>
              </div>
            </div>

            <div className="att-sdk-box">
              <div>
                <strong>Ingest Endpoint:</strong> <code>POST {deviceMeta.ingest_endpoint}</code>
              </div>
              <div>
                <strong>Auth Header:</strong> <code>x-device-api-key: &lt;ATTENDANCE_SYNC_API_KEY&gt;</code>
              </div>
              <div>
                <strong>Normalized Payload:</strong>{" "}
                <code>{`{ "deviceSn": "DEV-001", "punches": [{ "biometricPin": "101", "punchedAt": "2026-12-19T08:28:00+03:00", "direction": "IN", "verifyMode": "FINGERPRINT" }] }`}</code>
              </div>
            </div>

            <div className="att-table-wrap">
              <table className="att-table">
                <thead>
                  <tr>
                    <th>Device Name</th>
                    <th>Serial Number (SN)</th>
                    <th>Adapter / Vendor</th>
                    <th>Location</th>
                    <th>Last Seen</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {devices.map((dev) => (
                    <tr key={dev.id}>
                      <td><strong>{dev.name}</strong></td>
                      <td><code>{dev.device_sn}</code></td>
                      <td><span className="att-source-pill">{dev.vendor}</span></td>
                      <td>{dev.location || "-"}</td>
                      <td>{dev.last_seen_at ? new Date(dev.last_seen_at).toLocaleString() : "Never synced"}</td>
                      <td>
                        <button
                          type="button"
                          className={`att-status ${dev.is_active ? "att-status--present" : "att-status--absent"}`}
                          style={{ border: "none", cursor: "pointer" }}
                          onClick={() => handleToggleDeviceActive(dev)}
                        >
                          {dev.is_active ? "ACTIVE" : "INACTIVE"}
                        </button>
                      </td>
                      <td>
                        <div className="att-actions-row">
                          <Tooltip content="Edit Device" position="top">
                            <button type="button" className="att-icon-btn" onClick={() => openDeviceEdit(dev)}>
                              <IconEdit size={15} />
                            </button>
                          </Tooltip>
                          <Tooltip content="Delete Device" position="top">
                            <button
                              type="button"
                              className="att-icon-btn att-icon-btn--danger"
                              onClick={() =>
                                setDeleteTarget({
                                  kind: "device",
                                  id: dev.id,
                                  label: `${dev.name} (${dev.device_sn})`,
                                })
                              }
                            >
                              <IconTrash size={15} />
                            </button>
                          </Tooltip>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!devices.length && (
                    <tr>
                      <td colSpan={7} style={{ padding: 18 }}>
                        <EmptyState
                          icon={IconFingerprint}
                          title="No biometric devices registered"
                          description="Register a device Serial Number now or use CSV/Excel import and the Test Punch Simulator until hardware arrives."
                          actionLabel="Register Device"
                          onAction={openDeviceCreate}
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="att-card att-form-card">
            <div className="att-card-head">
              <div>
                <h3>Employee Biometric PIN Assignments</h3>
                <p>Assign a unique numeric Biometric PIN to each employee so device punches resolve automatically.</p>
              </div>
            </div>

            <form className="att-mapping-form" onSubmit={handleSaveMapping}>
              <select
                className="idme-modal-select"
                value={mappingForm.employee_id}
                onChange={(e) => setMappingForm((m) => ({ ...m, employee_id: e.target.value }))}
              >
                <option value="">Select Employee...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.role})
                  </option>
                ))}
              </select>
              <input
                className="idme-modal-input"
                placeholder="Biometric PIN (e.g. 101)"
                value={mappingForm.biometric_user_id}
                onChange={(e) => setMappingForm((m) => ({ ...m, biometric_user_id: e.target.value }))}
              />
              <input
                className="idme-modal-input"
                placeholder="Device SN or default"
                value={mappingForm.device_id}
                onChange={(e) => setMappingForm((m) => ({ ...m, device_id: e.target.value }))}
              />
              <button type="submit" className="att-btn att-btn--primary" disabled={savingMapping}>
                {savingMapping ? "Saving..." : "Assign PIN"}
              </button>
            </form>

            <div className="att-table-wrap">
              <table className="att-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Biometric PIN</th>
                    <th>Device</th>
                    <th>Method</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {mappings.map((m) => (
                    <tr key={m.id}>
                      <td>{m.employee_name}</td>
                      <td><code>{m.biometric_user_id}</code></td>
                      <td>{m.device_id}</td>
                      <td>{m.auth_method}</td>
                      <td>
                        <Tooltip content="Remove Biometric Mapping" position="top">
                          <button
                            type="button"
                            className="att-icon-btn att-icon-btn--danger"
                            onClick={() =>
                              setDeleteTarget({
                                kind: "mapping",
                                id: m.id,
                                label: `${m.employee_name} (PIN ${m.biometric_user_id})`,
                              })
                            }
                          >
                            <IconTrash size={15} />
                          </button>
                        </Tooltip>
                      </td>
                    </tr>
                  ))}
                  {!mappings.length && (
                    <tr>
                      <td colSpan={5} className="att-empty">
                        No biometric PINs mapped yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: SHIFT RULES */}
      {tab === "shift" && (
        <div className="ita-tab-panel">
          <form className="att-card att-form-card" onSubmit={handleSaveShiftRule}>
            <h3>
              <IconSettings size={18} /> Shift &amp; Working-Hours Rules
            </h3>
            <div className="att-form-grid">
              <label className="idme-modal-field">
                <span>Shift Start Time</span>
                <input
                  type="time"
                  className="idme-modal-input"
                  value={shiftRule.start_time}
                  onChange={(e) => setShiftRule((r) => ({ ...r, start_time: e.target.value }))}
                />
              </label>
              <label className="idme-modal-field">
                <span>Shift End Time</span>
                <input
                  type="time"
                  className="idme-modal-input"
                  value={shiftRule.end_time}
                  onChange={(e) => setShiftRule((r) => ({ ...r, end_time: e.target.value }))}
                />
              </label>
              <label className="idme-modal-field">
                <span>Late Grace Period (min)</span>
                <input
                  type="number"
                  min="0"
                  max="180"
                  className="idme-modal-input"
                  value={shiftRule.grace_minutes}
                  onChange={(e) => setShiftRule((r) => ({ ...r, grace_minutes: Number(e.target.value) }))}
                />
              </label>
              <label className="idme-modal-field">
                <span>Half-Day Max Hours</span>
                <input
                  type="number"
                  min="1"
                  max="12"
                  step="0.5"
                  className="idme-modal-input"
                  value={shiftRule.half_day_hours}
                  onChange={(e) => setShiftRule((r) => ({ ...r, half_day_hours: Number(e.target.value) }))}
                />
              </label>
              <label className="idme-modal-field">
                <span>Overtime Threshold (hrs)</span>
                <input
                  type="number"
                  min="1"
                  max="16"
                  step="0.5"
                  className="idme-modal-input"
                  value={shiftRule.overtime_threshold_hours}
                  onChange={(e) =>
                    setShiftRule((r) => ({ ...r, overtime_threshold_hours: Number(e.target.value) }))
                  }
                />
              </label>
              <label className="idme-modal-field">
                <span>Timezone (EAT UTC+3)</span>
                <input
                  type="text"
                  className="idme-modal-input"
                  value={shiftRule.timezone || "Africa/Addis_Ababa"}
                  onChange={(e) => setShiftRule((r) => ({ ...r, timezone: e.target.value }))}
                />
              </label>
            </div>
            <div className="att-working-days">
              <span>Working Days</span>
              <div className="att-day-pills">
                {ALL_WEEK_DAYS.map((day) => {
                  const active = (shiftRule.working_days || []).includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      className={`att-day-pill ${active ? "active" : ""}`}
                      onClick={() =>
                        setShiftRule((r) => ({
                          ...r,
                          working_days: active
                            ? r.working_days.filter((d) => d !== day)
                            : [...(r.working_days || []), day],
                        }))
                      }
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="submit" className="att-btn att-btn--primary" disabled={savingShift}>
              {savingShift ? "Saving..." : "Save Shift Rules"}
            </button>
          </form>
        </div>
      )}

      {/* Manual Entry / Edit Modal */}
      <LockedModal
        isOpen={manualModalOpen}
        overlayClassName="idme-modal-overlay"
        containerClassName="idme-modal-container"
      >
        <header className="idme-modal-header">
          <div>
            <h2 className="idme-modal-title">
              {editingLog ? "Edit Attendance Record" : "Manual Attendance Entry"}
            </h2>
            <p className="idme-modal-subtitle">Admin correction &amp; manual logging (audited)</p>
          </div>
          <button type="button" className="idme-modal-close" aria-label="Close" onClick={() => setManualModalOpen(false)}>
            <IconX size={18} />
          </button>
        </header>
        <div className="idme-modal-body">
          <form className="idme-modal-form" onSubmit={handleSaveManual}>
            <label className="idme-modal-field">
              <span>Employee</span>
              <select
                className="idme-modal-select"
                value={manualForm.employee_id}
                disabled={Boolean(editingLog)}
                onChange={(e) => setManualForm((f) => ({ ...f, employee_id: e.target.value }))}
                required
              >
                <option value="">Select Employee</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.role})
                  </option>
                ))}
              </select>
            </label>
            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Date</span>
                <input
                  type="date"
                  className="idme-modal-input"
                  value={manualForm.attendance_date}
                  disabled={Boolean(editingLog)}
                  onChange={(e) => setManualForm((f) => ({ ...f, attendance_date: e.target.value }))}
                  required
                />
              </label>
              <label className="idme-modal-field">
                <span>Status (leave Auto for rule calculation)</span>
                <select
                  className="idme-modal-select"
                  value={manualForm.status}
                  onChange={(e) => setManualForm((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="">Auto (from shift rules)</option>
                  <option value="PRESENT">Present</option>
                  <option value="LATE">Late</option>
                  <option value="HALF_DAY">Half-Day</option>
                  <option value="OVERTIME">Overtime</option>
                  <option value="ABSENT">Absent</option>
                </select>
              </label>
            </div>
            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Check-In Time</span>
                <input
                  type="time"
                  className="idme-modal-input"
                  value={manualForm.check_in}
                  onChange={(e) => setManualForm((f) => ({ ...f, check_in: e.target.value }))}
                />
              </label>
              <label className="idme-modal-field">
                <span>Check-Out Time</span>
                <input
                  type="time"
                  className="idme-modal-input"
                  value={manualForm.check_out}
                  onChange={(e) => setManualForm((f) => ({ ...f, check_out: e.target.value }))}
                />
              </label>
            </div>
            <label className="idme-modal-field">
              <span>Notes / Reason</span>
              <input
                className="idme-modal-input"
                value={manualForm.notes}
                onChange={(e) => setManualForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Reason or note for audit trail"
              />
            </label>
            <footer className="idme-modal-actions">
              <button type="button" className="idme-modal-btn-secondary" onClick={() => setManualModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="idme-modal-btn-primary" disabled={savingManual}>
                {savingManual ? "Saving..." : "Save Record"}
              </button>
            </footer>
          </form>
        </div>
      </LockedModal>

      {/* CSV / Excel Bulk Import Modal */}
      <LockedModal
        isOpen={importModalOpen}
        overlayClassName="idme-modal-overlay"
        containerClassName="idme-modal-container"
        autoFocus={false}
      >
        <header className="idme-modal-header">
          <div>
            <h2 className="idme-modal-title">Import Device Export (CSV / Excel)</h2>
            <p className="idme-modal-subtitle">
              Columns: <code>attendance_date</code>, <code>employee_email</code> or <code>biometric_user_id</code>, <code>check_in</code>, <code>check_out</code>
            </p>
          </div>
          <button type="button" className="idme-modal-close" aria-label="Close" onClick={() => setImportModalOpen(false)}>
            <IconX size={18} />
          </button>
        </header>
        <div className="idme-modal-body">
          <form className="idme-modal-form" onSubmit={handleImportSubmit}>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="idme-modal-input"
              style={{ paddingTop: "8px" }}
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
            />
            {importResult && (
              <div className="idme-modal-message info">
                Imported: <strong>{importResult.imported}</strong> · Skipped: <strong>{importResult.skipped}</strong>
                {importResult.errors?.length > 0 && (
                  <ul style={{ marginTop: 6, paddingLeft: 16 }}>
                    {importResult.errors.slice(0, 5).map((err, i) => (
                      <li key={i}>Row {err.row}: {err.reason}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <footer className="idme-modal-actions">
              <button type="button" className="idme-modal-btn-secondary" onClick={() => setImportModalOpen(false)}>
                Close
              </button>
              <button type="submit" className="idme-modal-btn-primary" disabled={importing}>
                {importing ? "Importing..." : "Upload & Import"}
              </button>
            </footer>
          </form>
        </div>
      </LockedModal>

      {/* Register / Edit Biometric Device Modal */}
      <LockedModal
        isOpen={deviceModalOpen}
        overlayClassName="idme-modal-overlay"
        containerClassName="idme-modal-container"
      >
        <header className="idme-modal-header">
          <div>
            <h2 className="idme-modal-title">
              {editingDevice ? "Edit Biometric Device" : "Register Biometric Device"}
            </h2>
            <p className="idme-modal-subtitle">Devices authenticate against ATTENDANCE_SYNC_API_KEY</p>
          </div>
          <button type="button" className="idme-modal-close" aria-label="Close" onClick={() => setDeviceModalOpen(false)}>
            <IconX size={18} />
          </button>
        </header>
        <div className="idme-modal-body">
          <form className="idme-modal-form" onSubmit={handleSaveDevice}>
            <label className="idme-modal-field">
              <span>Device Name *</span>
              <input
                className="idme-modal-input"
                required
                placeholder="e.g. Main Reception Scanner"
                value={deviceForm.name}
                onChange={(e) => setDeviceForm((f) => ({ ...f, name: e.target.value }))}
              />
            </label>
            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Device Serial Number (SN) *</span>
                <input
                  className="idme-modal-input"
                  required
                  placeholder="e.g. ZK-2026-001"
                  value={deviceForm.device_sn}
                  onChange={(e) => setDeviceForm((f) => ({ ...f, device_sn: e.target.value }))}
                />
              </label>
              <label className="idme-modal-field">
                <span>Adapter / Vendor</span>
                <select
                  className="idme-modal-select"
                  value={deviceForm.vendor}
                  onChange={(e) => setDeviceForm((f) => ({ ...f, vendor: e.target.value }))}
                >
                  <option value="GENERIC_JSON">Generic JSON Push (Active)</option>
                  <option value="ZKTECO_ADMS">ZKTeco ADMS / iClock (Ready)</option>
                  <option value="HIKVISION_ISAPI">Hikvision ISAPI (Ready)</option>
                </select>
              </label>
            </div>
            <label className="idme-modal-field">
              <span>Location</span>
              <input
                className="idme-modal-input"
                placeholder="e.g. Ground Floor Entrance"
                value={deviceForm.location}
                onChange={(e) => setDeviceForm((f) => ({ ...f, location: e.target.value }))}
              />
            </label>
            <label className="notif-audio-switch">
              <input
                type="checkbox"
                checked={deviceForm.is_active}
                onChange={(e) => setDeviceForm((f) => ({ ...f, is_active: e.target.checked }))}
              />
              <span>Device Active (accepting ingestion)</span>
            </label>
            <footer className="idme-modal-actions">
              <button type="button" className="idme-modal-btn-secondary" onClick={() => setDeviceModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="idme-modal-btn-primary" disabled={savingDevice}>
                {savingDevice ? "Saving..." : "Save Device"}
              </button>
            </footer>
          </form>
        </div>
      </LockedModal>

      {/* Admin Test Punch Simulator Modal */}
      <LockedModal
        isOpen={simModalOpen}
        overlayClassName="idme-modal-overlay"
        containerClassName="idme-modal-container"
      >
        <header className="idme-modal-header">
          <div>
            <h2 className="idme-modal-title">Simulate Test Punch (Admin Demo Only)</h2>
            <p className="idme-modal-subtitle">Records source=&quot;SIMULATED&quot; to test shift rules, notifications, and reports before scanner delivery</p>
          </div>
          <button type="button" className="idme-modal-close" aria-label="Close" onClick={() => setSimModalOpen(false)}>
            <IconX size={18} />
          </button>
        </header>
        <div className="idme-modal-body">
          <form className="idme-modal-form" onSubmit={handleSimulatePunch}>
            <label className="idme-modal-field">
              <span>Employee *</span>
              <select
                className="idme-modal-select"
                required
                value={simForm.employee_id}
                onChange={(e) => setSimForm((f) => ({ ...f, employee_id: e.target.value }))}
              >
                <option value="">Select Employee...</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.role})
                  </option>
                ))}
              </select>
            </label>
            <div className="idme-modal-row">
              <label className="idme-modal-field">
                <span>Direction</span>
                <select
                  className="idme-modal-select"
                  value={simForm.direction}
                  onChange={(e) => setSimForm((f) => ({ ...f, direction: e.target.value }))}
                >
                  <option value="IN">Check-In (IN)</option>
                  <option value="OUT">Check-Out (OUT)</option>
                </select>
              </label>
              <label className="idme-modal-field">
                <span>EAT Timestamp (UTC+3)</span>
                <input
                  type="datetime-local"
                  className="idme-modal-input"
                  required
                  value={simForm.timestamp}
                  onChange={(e) => setSimForm((f) => ({ ...f, timestamp: e.target.value }))}
                />
              </label>
            </div>
            <label className="idme-modal-field">
              <span>Simulation Note</span>
              <input
                className="idme-modal-input"
                value={simForm.notes}
                onChange={(e) => setSimForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </label>
            <footer className="idme-modal-actions">
              <button type="button" className="idme-modal-btn-secondary" onClick={() => setSimModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="idme-modal-btn-primary" disabled={simulating}>
                {simulating ? "Simulating..." : "Run Test Punch"}
              </button>
            </footer>
          </form>
        </div>
      </LockedModal>

      <ConfirmDangerModal
        isOpen={Boolean(deleteTarget)}
        title="Confirm Deletion"
        targetLabel={deleteTarget?.label || ""}
        warningText="This permanently deletes the selected attendance or biometric record."
        requireAcknowledge
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
