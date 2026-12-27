import "./DateRangeFilter.css";

export default function DateRangeFilter({ value, onChange }) {
  function handleChange(field, fieldValue) {
    onChange({ ...value, [field]: fieldValue });
  }

  function handleClear() {
    onChange({ startDate: "", endDate: "" });
  }

  const hasRange = value.startDate || value.endDate;

  return (
    <div className="date-range-filter">
      <label className="date-range-filter__field">
        <span>From</span>
        <input
          type="date"
          value={value.startDate || ""}
          max={value.endDate || undefined}
          onChange={(e) => handleChange("startDate", e.target.value)}
        />
      </label>
      <label className="date-range-filter__field">
        <span>To</span>
        <input
          type="date"
          value={value.endDate || ""}
          min={value.startDate || undefined}
          onChange={(e) => handleChange("endDate", e.target.value)}
        />
      </label>
      {hasRange && (
        <button
          type="button"
          className="date-range-filter__clear"
          onClick={handleClear}
        >
          Clear
        </button>
      )}
    </div>
  );
}
