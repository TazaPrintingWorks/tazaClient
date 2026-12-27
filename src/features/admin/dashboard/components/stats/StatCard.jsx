import { useNavigate } from "react-router-dom";
import "./StatCard.css";
import "../shared.css";

export default function StatCard({
  icon: Icon,
  tone = "neutral",
  label,
  value,
  trendLabel,
  trendDirection = "neutral",
  to,
  onClick,
}) {
  const navigate = useNavigate();
  const toneColor = {
    green: "var(--text-primary)",
    red: "var(--error)",
    amber: "var(--warning)",
    neutral: "var(--text-primary)",
    indigo: "var(--text-primary)",
    violet: "var(--text-primary)",
    navy: "var(--text-primary)",
  }[tone] || "var(--text-primary)";

  const isClickable = Boolean(to || onClick);

  const handleActivate = () => {
    if (typeof onClick === "function") {
      onClick();
    } else if (to) {
      navigate(to);
    }
  };

  const handleKeyDown = (e) => {
    if (!isClickable) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleActivate();
    }
  };

  return (
    <div
      className={`card stat-card${isClickable ? " stat-card--clickable" : ""}`}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={isClickable ? handleActivate : undefined}
      onKeyDown={isClickable ? handleKeyDown : undefined}
    >
      <div className={`stat-icon chip-${tone}`}>
        {Icon && <Icon size={20} stroke={1.75} />}
      </div>
      <div className="stat-body">
        <span className="stat-label" style={{ color: toneColor }}>
          {label}
        </span>
        <span className="stat-value">{value}</span>
        {trendLabel && (
          <span className={`stat-trend ${trendDirection}`}>{trendLabel}</span>
        )}
      </div>
    </div>
  );
}
