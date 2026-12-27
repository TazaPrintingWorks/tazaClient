/**
 * Formats an ISO timestamp into a compact, locale-aware date + time string.
 * e.g. "22 Jul 2026, 4:44 PM"
 */
export function formatDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Relative "time ago" label for the table's compact timestamp column.
 */
export function formatRelativeTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";

  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.round(diffMs / 1000);
  const diffMin = Math.round(diffSec / 60);
  const diffHr = Math.round(diffMin / 60);
  const diffDay = Math.round(diffHr / 24);

  if (diffSec < 60) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDateTime(isoString);
}

/**
 * Resolves the "who did this" label — admin actor, end-user actor,
 * or a system fallback for unattended jobs.
 */
export function getActorEmail(log) {
  const actorName = log.employee_name || log.new_value?._actor?.name || null;
  if (actorName && log.employee_email) {
    return `${actorName} (${log.employee_email})`;
  }
  if (actorName) return actorName;
  return (
    log.employee_email ||
    (log.new_value?._actor?.claimed_email
      ? `${log.new_value._actor.claimed_email} (unverified)`
      : null)
  );
}

export function getActorRole(log) {
  const baseRole =
    log.employee_role ||
    log.new_value?._actor?.role ||
    (log.new_value?._actor?.verified === false
      ? "Unverified attempt"
      : log.employee_id || log.employee_email
        ? "Employee"
        : "System");
  const via = log.new_value?._actor?.via_staff_dashboard;
  return via ? `${baseRole} (via ${via} dashboard)` : baseRole;
}

/**
 * Turns "CREATE_JOB_ORDER_FAILED" into "Create job order failed".
 */
export function humanizeAction(action) {
  if (!action) return "—";
  return String(action)
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function humanizeEntity(entity) {
  if (!entity) return "—";
  const text = String(entity).replace(/[_-]+/g, " ").trim();
  const singular = text
    .replace(/ies$/i, "y")
    .replace(/(sses|shes|ches|xes|zes)$/i, "s")
    .replace(/(?<!ss|us|is)s$/i, "");
  return singular
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function truncateId(id, length = 8) {
  if (!id || id === "None") return "—";
  return id.length > length ? `${id.slice(0, length)}…` : id;
}

/**
 * Builds the sorted list of field names that appear in either the old
 * or new value snapshot, so the detail view can render a full diff.
 */
export function getDiffKeys(oldValue, newValue) {
  const keys = new Set([
    ...Object.keys(oldValue || {}),
    ...Object.keys(newValue || {}),
  ]);
  return Array.from(keys).sort();
}

export function formatCellValue(value) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
