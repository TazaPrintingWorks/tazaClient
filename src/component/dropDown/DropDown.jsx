import "./DropDown.css";

export default function DropDown({ data = [], selected = "", onSelect }) {
  return (
    <div className="ddc-date-selector">
      <select value={selected} onChange={(e) => onSelect(e.target.value)}>
        {data.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </div>
  );
}
