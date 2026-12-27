import { selectUsers } from "@/stateManagement/slices/user/userSlice";
import { FiUser } from "react-icons/fi";
import { useSelector } from "react-redux";

export default function RegisterdByDropDown({ setFilter, filter }) {
  const employees = useSelector(selectUsers);
  const employeesWithRole = employees.filter(
    (user) => user.role === "admin" || user.role === "store_keeper",
  );
  return (
    <div className="stk-date-selector">
      <FiUser className="stk-icon" />
      {/* Styles form DateDropDown.css file */}
      <select
        value={filter.registered_by}
        onChange={(e) => {
          setFilter((prev) => ({ ...prev, registered_by: e.target.value }));
        }}
      >
        <option value="all">All Registered By</option>
        {employeesWithRole?.map((employee) => (
          <option key={employee.id} value={employee.id}>
            {employee.name}
          </option>
        ))}
      </select>
    </div>
  );
}
