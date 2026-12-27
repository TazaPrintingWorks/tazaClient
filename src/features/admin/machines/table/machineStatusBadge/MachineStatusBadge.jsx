import "./MachineStatusBadge.css";

const STYLES = {
  active: { bg: "#d1fae5", color: "#065f46" },
  inactive: { bg: "#fef3c7", color: "#92400e" },
  maintenance: { bg: "#dbeafe", color: "#1e40af" },
  retired: { bg: "#fee2e2", color: "#991b1b" },
};

const MachineStatusBadge = ({ status }) => {
  const s = STYLES[status] || { bg: "#f3f4f6", color: "#374151" };
  return (
    <span
      className="m-status-badge"
      style={{ background: s.bg, color: s.color }}
    >
      {status}
    </span>
  );
};

export default MachineStatusBadge;
