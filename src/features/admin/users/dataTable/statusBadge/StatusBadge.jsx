import "./StatusBadge.css";

const STATUS_STYLES = {
  pending: { bg: "#fef9c3", color: "#0f6878" },
  active: { bg: "#d1fae5", color: "#065f46" },
  suspended: { bg: "#fef3c7", color: "#92400e" },
  disabled: { bg: "#fee2e2", color: "#991b1b" },
};

const RoleBadge_STYLES = {
  admin: { bg: "#ede9fe", color: "#5b21b6" },
  assistant: { bg: "#dbeafe", color: "#1e40af" },
  store_keeper: { bg: "#fef3c7", color: "#92400e" },
};

const StatusBadge = ({ value, type = "status" }) => {
  const styles =
    type === "status" ? STATUS_STYLES[value] : RoleBadge_STYLES[value];
  if (!styles)
    return (
      <span>
        {value?.charAt(0).toUpperCase() + value?.slice(1).replace("_", " ")}
      </span>
    );

  return (
    <span
      className="status-badge"
      style={{ background: styles.bg, color: styles.color }}
    >
      {value?.charAt(0).toUpperCase() + value?.slice(1).replace("_", " ")}
    </span>
  );
};

export default StatusBadge;
