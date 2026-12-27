import { useNavigate } from "react-router-dom";
import "./StatCard.css";

const StatCard = ({ icon: Icon, count, label, color, to, onClick, active = false }) => {
  const navigate = useNavigate();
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
      className={`stat-card${isClickable ? " stat-card--clickable" : ""}${active ? " stat-card--active" : ""}`}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      aria-pressed={isClickable && active ? true : undefined}
      onClick={isClickable ? handleActivate : undefined}
      onKeyDown={isClickable ? handleKeyDown : undefined}
    >
      <div className="stat-icon" style={{ color }}>
        <Icon size={22} stroke={1.8} />
      </div>
      <div className="stat-info">
        <span className="stat-count">{count}</span>
        <span className="stat-label">{label}</span>
      </div>
    </div>
  );
};

export default StatCard;
