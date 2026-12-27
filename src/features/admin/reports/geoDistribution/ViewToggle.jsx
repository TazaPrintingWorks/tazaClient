import "./ViewToggle.css";

const VIEWS = [
  { key: "region", label: "Nationwide" },
  { key: "subcity", label: "Addis Ababa" },
];

export default function ViewToggle({ level, onChange }) {
  return (
    <div className="view-toggle" role="tablist" aria-label="View">
      {VIEWS.map((v) => (
        <button
          key={v.key}
          type="button"
          role="tab"
          aria-selected={level === v.key}
          className={`view-toggle__btn ${
            level === v.key ? "view-toggle__btn--active" : ""
          }`}
          onClick={() => onChange(v.key)}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}
