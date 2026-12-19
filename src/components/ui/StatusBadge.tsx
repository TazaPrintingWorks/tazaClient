import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  LockKeyhole,
  PauseCircle,
  PlayCircle,
  XCircle,
} from "lucide-react";

export type BadgeTone = "slate" | "amber" | "emerald" | "crimson" | "neutral";

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: "clock" | "play" | "pause" | "done" | "warning" | "blocked" | "danger" | "none";
}

function defaultToneForStatus(raw: string): { tone: BadgeTone; icon: StatusBadgeProps["icon"] } {
  const value = raw.toUpperCase();
  if (
    value.includes("APPROVED") ||
    value === "CLEARED" ||
    value === "COMPLETED" ||
    value === "DELIVERED" ||
    value === "DELIVERED_AND_CLOSED" ||
    value === "RECEIVED" ||
    value === "OK"
  ) {
    return { tone: "emerald", icon: "done" };
  }
  if (
    value === "IN_PROGRESS" ||
    value === "MASS_PRODUCTION" ||
    value === "SAMPLE_PRODUCTION" ||
    value === "DESIGN_IN_PROGRESS" ||
    value === "DESIGN_SUBMITTED" ||
    value === "READY_FOR_DELIVERY"
  ) {
    return { tone: "slate", icon: "play" };
  }
  if (value === "PAUSED" || value === "ON_HOLD" || value === "WAITING_MATERIALS") {
    return { tone: "amber", icon: "pause" };
  }
  if (
    value.includes("PENDING") ||
    value.includes("AWAITING") ||
    value.includes("QUEUED") ||
    value === "IN_TRANSIT" ||
    value === "HIGH" ||
    value === "TAZA"
  ) {
    return { tone: "amber", icon: "clock" };
  }
  if (
    value.includes("REJECTED") ||
    value.includes("BOUNCED") ||
    value.includes("CANCELLED") ||
    value === "URGENT" ||
    value === "OVERDUE" ||
    value === "OUT_OF_STOCK"
  ) {
    return { tone: "crimson", icon: "danger" };
  }
  if (value === "CLIENT") {
    return { tone: "neutral", icon: "none" };
  }
  return { tone: "neutral", icon: "none" };
}

/** Semantic icon + color + text badge used consistently across lists and detail views. */
export function StatusBadge({ label, tone, icon }: StatusBadgeProps) {
  const fallback = defaultToneForStatus(label);
  const finalTone = tone ?? fallback.tone;
  const finalIcon = icon ?? fallback.icon;

  const Icon =
    finalIcon === "done"
      ? CheckCircle2
      : finalIcon === "play"
        ? PlayCircle
        : finalIcon === "pause"
          ? PauseCircle
          : finalIcon === "warning"
            ? AlertTriangle
            : finalIcon === "blocked"
              ? LockKeyhole
              : finalIcon === "danger"
                ? XCircle
                : finalIcon === "clock"
                  ? Clock3
                  : null;

  return (
    <span className={`ui-status-badge ui-tone-${finalTone}`}>
      {Icon && <Icon size={13} aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}

export function inferStatusBadgeTone(status: string): BadgeTone {
  return defaultToneForStatus(status).tone;
}
