import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  IconUsersGroup,
  IconUserCheck,
  IconUserExclamation,
  IconUserOff,
  IconPlus,
  IconHome,
  IconChevronRight,
  IconUser,
} from "@tabler/icons-react";

import StatCard from "./statCard/StatCard";
import UsersFilterBar from "./usersFilterBar/UsersFilterBar";
import UsersTable from "./dataTable/UsersTable";
import UsersPagination from "./usersPagination/UsersPagination";
import UserFormModal from "./userInsertionAndUpdateForm/UserFormModal";
import "./Users.css";
import { useToast } from "../../../hooks/useToast";
import Loader from "../../../component/Loader/Loader";
import useInitialPageLoader from "../../../hooks/useInitialPageLoader";
import { useDispatch, useSelector } from "react-redux";
import {
  selectUsers,
  selectUserStats,
  deleteUserAsync,
} from "../../../stateManagement/slices/user/userSlice";

const Users = () => {
  const navigate = useNavigate();
  const users = useSelector(selectUsers);
  const loading = useSelector((state) => state.users.loading);
  const pagePreloading = useInitialPageLoader();
  const stats = useSelector(selectUserStats);
  const dispatch = useDispatch();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all roles");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);

  // ── Filtered list ─────────────────────────────────────────────
  const filtered = useMemo(() => {
    return users
      .filter((u) => {
      const q = search.toLowerCase()?.trim();
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q);
      const matchRole =
        roleFilter?.toLocaleLowerCase() === "all roles" ||
        u.role === roleFilter?.toLocaleLowerCase();
      const matchStatus =
        statusFilter?.toLocaleLowerCase() === "all status" ||
        u.account_status === statusFilter?.toLocaleLowerCase();
      return matchSearch && matchRole && matchStatus;
      })
      .sort((a, b) => {
        const aDeleted = a.account_status === "disabled" ? 1 : 0;
        const bDeleted = b.account_status === "disabled" ? 1 : 0;
        return aDeleted - bDeleted;
      });
  }, [users, search, roleFilter, statusFilter]);

  // ── Paginated slice ───────────────────────────────────────────
  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  // ── Handlers ──────────────────────────────────────────────────
  const handleAddNew = () => {
    setEditUser(null);
    setIsFormOpen(true);
  };

  const handleEdit = (user) => {
    setEditUser(user);
    setIsFormOpen(true);
  };

  const handleDelete = async (user) => {
    if (user.account_status === "disabled") return;
    const confirmed = window.confirm(
      `Soft-delete ${user.name}? The account will be preserved for audit history and moved to the bottom of the list.`,
    );
    if (!confirmed) return;
    const result = await dispatch(deleteUserAsync(user.id));
    if (deleteUserAsync.fulfilled.match(result)) {
      showToast("success", "User soft-deleted successfully");
    } else {
      const message = result.payload?.detail || result.payload || "Unable to delete user";
      showToast("error", message);
    }
  };

  const handleSearch = (val) => {
    setSearch(val);
    setPage(1);
  };
  const handleRole = (val) => {
    setRoleFilter(val);
    setPage(1);
  };
  const handleStatus = (val) => {
    setStatusFilter(val);
    setPage(1);
  };

  return (
    <div className="users-page page-loader-host">
      {(pagePreloading || loading) && <Loader />}
      {/* ── Header ─────────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Users</h1>
          <nav className="breadcrumb">
            <IconHome size={14} />
            <span
              role="button"
              tabIndex={0}
              style={{ cursor: "pointer" }}
              onClick={() => navigate("/dashboard")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") navigate("/dashboard");
              }}
            >
              Home
            </span>
            <IconChevronRight size={13} />
            <span className="bc-current">Users</span>
          </nav>
        </div>
        <button className="btn-add-user" onClick={handleAddNew}>
          <IconPlus size={16} stroke={2.5} />
          Add New User
        </button>
      </div>

      {/* ── Stat Cards ──────────────────────────────────────── */}
      <div className="stats-row">
        <StatCard
          icon={IconUsersGroup}
          count={stats.total}
          label="Total Users"
          color="var(--brand-indigo)"
          active={statusFilter === "All Status"}
          onClick={() => {
            setStatusFilter("All Status");
            setPage(1);
          }}
        />
        <StatCard
          icon={IconUserCheck}
          count={stats.active}
          label="Active Users"
          color="var(--success)"
          active={statusFilter === "active"}
          onClick={() => {
            setStatusFilter("active");
            setPage(1);
          }}
        />
        <StatCard
          icon={IconUserExclamation}
          count={stats.suspended}
          label="Suspended Users"
          color="#f59e0b"
          active={statusFilter === "suspended"}
          onClick={() => {
            setStatusFilter("suspended");
            setPage(1);
          }}
        />
        <StatCard
          icon={IconUserOff}
          count={stats.disabled}
          label="Disabled Users"
          color="var(--error)"
          active={statusFilter === "disabled"}
          onClick={() => {
            setStatusFilter("disabled");
            setPage(1);
          }}
        />

        <StatCard
          icon={IconUser}
          count={stats.pending}
          label="Onbording Users"
          color="#0f6878"
          active={statusFilter === "pending"}
          onClick={() => {
            setStatusFilter("pending");
            setPage(1);
          }}
        />
      </div>

      {/* ── Table Card ──────────────────────────────────────── */}
      <div className="table-card">
        <UsersFilterBar
          search={search}
          onSearch={handleSearch}
          roleFilter={roleFilter}
          onRoleFilter={handleRole}
          statusFilter={statusFilter}
          onStatusFilter={handleStatus}
        />
        <UsersTable users={paginated} onEdit={handleEdit} onDelete={handleDelete} />
        <UsersPagination
          total={filtered.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* ── Modals ──────────────────────────────────────────── */}
      <UserFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        editUser={editUser}
      />
    </div>
  );
};

export default Users;
