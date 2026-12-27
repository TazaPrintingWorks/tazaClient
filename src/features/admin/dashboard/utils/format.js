// Shared formatting helpers for the dashboard.
import { formatCompactNumber, formatCompactCurrency } from "@/utils/formatCompactNumber";

export function formatETB(value = 0) {
  return formatCompactCurrency(value, "ETB");
}

export function formatCompactETB(value = 0) {
  return formatCompactCurrency(value, "ETB");
}

export function formatNumber(value = 0) {
  return formatCompactNumber(value);
}

export function formatPct(value = 0) {
  const number = Number(value);
  return `${Number.isFinite(number) ? number.toFixed(1) : "0.0"}%`;
}

// Maps arbitrary job-status strings to a status-pill CSS class.
export function statusToClass(status = '') {
  const key = status.toLowerCase();
  if (key.includes('pend')) return 'status-pending';
  if (key.includes('complet') || key.includes('paid') || key.includes('done')) return 'status-completed';
  if (key.includes('cancel')) return 'status-cancelled';
  if (key.includes('progress') || key.includes('design')) return 'status-inprogress';
  return 'status-default';
}
