import { IconEdit, IconLock, IconTrash } from "@tabler/icons-react";
import UserAvatar from "./userAvatar/UserAvatar";
import StatusBadge from "./statusBadge/StatusBadge";
import "./UsersTable.css";
import { formatLocalizedDateTime } from "../../../../utils/formatLocalizedDateTime";

const UsersTable = ({ users, onEdit, onDelete }) => {
  if (users.length === 0) {
    return (
      <div className="users-table-comp__empty">
        <p>No users found.</p>
      </div>
    );
  }

  return (
    <div className="users-table-comp__wrapper">
      <table className="users-table-comp__table">
        <thead>
          <tr>
            <th className="users-table-comp__col-num">#</th>
            <th>Full Name</th>
            <th>Email / Username</th>
            <th>Role</th>
            <th>Account Status</th>
            <th>Last Login</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user, idx) => (
            <tr
              key={user.id}
              className={`users-table-comp__row ${
                user.account_status === "disabled"
                  ? "users-table-comp__row--deleted"
                  : ""
              }`}
            >
              <td className="users-table-comp__col-num users-table-comp__text-muted">
                {idx + 1}
              </td>
              <td>
                <div className="users-table-comp__name-cell">
                  <UserAvatar name={user.name} size={33} />
                  <span className="users-table-comp__full-name">
                    {user.name}
                  </span>
                </div>
              </td>
              <td className="users-table-comp__text-muted">{user.email}</td>
              <td>
                <StatusBadge value={user.role} type="role" />
              </td>
              <td>
                <StatusBadge value={user.account_status} type="status" />
              </td>
              <td className="users-table-comp__text-muted">
                {formatLocalizedDateTime(user.last_login)}
              </td>
              <td>
                <div className="users-table-comp__action-btns">
                  <button
                    className="users-table-comp__action-btn users-table-comp__action-btn--edit"
                    title="Edit user"
                    onClick={() => onEdit(user)}
                  >
                    <IconEdit size={15} stroke={2} />
                  </button>
                  <button
                    className="users-table-comp__action-btn users-table-comp__action-btn--lock"
                    title="Change account status"
                    onClick={() =>
                      onEdit({
                        ...user,
                        account_status:
                          user.account_status === "active"
                            ? "suspended"
                            : "active",
                      })
                    }
                  >
                    <IconLock size={15} stroke={2} />
                  </button>
                  {user.account_status !== "disabled" && (
                    <button
                      className="users-table-comp__action-btn users-table-comp__action-btn--delete"
                      title="Soft-delete user"
                      onClick={() => onDelete(user)}
                    >
                      <IconTrash size={15} stroke={2} />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default UsersTable;
