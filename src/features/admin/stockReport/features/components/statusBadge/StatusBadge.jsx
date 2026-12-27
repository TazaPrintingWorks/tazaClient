import "./StatusBadge.css";

const statusColors = {
  OK: {
    bg: "bg-emerald-50",
    text: "text-emerald-600",
    dot: "#10B981",
    label: "In stock",
  },
  Low: {
    bg: "bg-amber-50",
    text: "text-amber-600",
    dot: "#F59E0B",
    label: "Low",
  },
  Critical: {
    bg: "bg-red-50",
    text: "text-red-600",
    dot: "#EF4444",
    label: "Out of stock",
  },
};

export default function StatusBadge({ status }) {
  // Mapping the status to a CSS class name
  const statusClass = statusColors[status]
    ? `sb-status--${status.toLowerCase()}`
    : "sb-status--ok";

  return <span className={`sb-badge ${statusClass}`}>{status}</span>;
}

export function MovementBadge({ type }) {
  // Mapping the movement type to a CSS class name
  const typeMap = {
    IN: "sb-movement--in",
    OUT: "sb-movement--out",
    DAMAGE: "sb-movement--damage",
  };

  return (
    <span className={`sb-badge ${typeMap[type] ?? "sb-movement--default"}`}>
      {type}
    </span>
  );
}
