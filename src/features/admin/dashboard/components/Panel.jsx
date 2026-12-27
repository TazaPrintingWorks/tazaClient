import { IconArrowRight } from "@tabler/icons-react";
import "./Panel.css";
import "./shared.css";
import { useNavigate } from "react-router-dom";

export default function Panel({ title, onViewAll, onExplore, children }) {
  const navigate = useNavigate();
  return (
    <div className="card panel">
      <div className="panel-header">
        <span className="panel-title">{title}</span>
        {onViewAll && (
          <button
            type="button"
            className="panel-link"
            onClick={() => navigate(onViewAll)}
          >
            View All
          </button>
        )}
      </div>

      {children}

      {onExplore && (
        <button
          type="button"
          className="panel-fab"
          onClick={onExplore}
          aria-label="Explore"
        >
          <IconArrowRight size={18} stroke={2} />
        </button>
      )}
    </div>
  );
}
