import "./UsersFilterBar.css";

const ROLES = ["All Roles", "Admin", "Assistant", "Store_keeper"];
const STATUSES = ["All Status", "Pending", "Active", "Suspended", "Disabled"];

const UsersFilterBar = ({
  search,
  onSearch,
  roleFilter,
  onRoleFilter,
  statusFilter,
  onStatusFilter,
}) => {
  return (
    <div className="filter-bar">
      <div className="search-wrap">
        <input
          className="search-input"
          placeholder="Search by name, email or role..."
          value={search}
          onChange={(e) => onSearch(e.target.value)}
        />
      </div>
      <div className="filter-controls">
        <div className="select-wrap">
          <select
            value={roleFilter}
            onChange={(e) => onRoleFilter(e.target.value)}
            className="filter-select"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div className="select-wrap">
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilter(e.target.value)}
            className="filter-select"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};

export default UsersFilterBar;
