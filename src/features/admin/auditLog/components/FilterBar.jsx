import { useState } from "react";
import { FiSearch, FiX } from "react-icons/fi";
import { useSelector } from "react-redux";
import {
  selectActions,
  selectEntities,
} from "@/stateManagement/auditLog/auditLogSlice";

export default function FilterBar({ filters, onApply, onClear, disabled }) {
  const [draft, setDraft] = useState(filters);
  const actions = useSelector(selectActions);
  const entities = useSelector(selectEntities);

  const ACTION_OPTIONS = ["All", ...(actions ?? [])].map((value) => ({
    value,
    label: value,
  }));

  const ENTITY_TYPE_OPTIONS = ["All", ...(entities ?? [])].map((value) => ({
    value,
    label: value,
  }));

  const hasActiveFilters = Object.values(filters).some(Boolean);

  const handleChange = (field) => (e) => {
    setDraft((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onApply(draft);
  };

  const handleClear = () => {
    onClear();
  };

  return (
    <form className="al-filterbar" onSubmit={handleSubmit}>
      <div className="al-filterbar__field">
        <label htmlFor="al-filter-action">Action</label>
        <select
          id="al-filter-action"
          value={draft.action}
          onChange={handleChange("action")}
        >
          {ACTION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="al-filterbar__field">
        <label htmlFor="al-filter-entity">Entity type</label>
        <select
          id="al-filter-entity"
          value={draft.entity_type}
          onChange={handleChange("entity_type")}
        >
          {ENTITY_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="al-filterbar__field">
        <label htmlFor="al-filter-user">Email</label>
        <input
          id="al-filter-user"
          type="text"
          placeholder="employee@gmail.com"
          value={draft.employee_email}
          onChange={handleChange("employee_email")}
        />
      </div>

      <div className="al-filterbar__actions">
        <button
          type="submit"
          className="al-btn al-btn--primary"
          disabled={disabled}
        >
          <FiSearch /> Apply
        </button>
        {hasActiveFilters && (
          <button
            type="button"
            className="al-btn al-btn--ghost"
            onClick={handleClear}
            disabled={disabled}
          >
            <FiX /> Clear
          </button>
        )}
      </div>
    </form>
  );
}
