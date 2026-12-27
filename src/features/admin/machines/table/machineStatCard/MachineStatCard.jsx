import { useNavigate } from "react-router-dom";
import "./MachineStatCard.css";

const MachineStatCard = ({
  icon: Icon,
  count,
  sublabel,
  color,
  to,
  onClick,
  active = false,
}) => {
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
      className={`m-stat-card${isClickable ? " m-stat-card--clickable" : ""}${active ? " m-stat-card--active" : ""}`}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : undefined}
      aria-pressed={isClickable && active ? true : undefined}
      onClick={isClickable ? handleActivate : undefined}
      onKeyDown={isClickable ? handleKeyDown : undefined}
    >
      <div className="m-stat-icon" style={{ color }}>
        <Icon size={24} stroke={1.6} />
      </div>
      <div className="m-stat-body">
        <span className="m-stat-count">{count}</span>
        <span className="m-stat-sub">{sublabel}</span>
      </div>
    </div>
  );
};

export default MachineStatCard;
