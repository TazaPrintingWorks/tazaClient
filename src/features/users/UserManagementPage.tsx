import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Edit3, Plus, Search, UserCog } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { ActionDrawer } from "../../components/ui/ActionDrawer";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { ApiError, apiClient } from "../../lib/api";
import { roleIds, type RoleId } from "../../lib/roles";
import { translate, type Language, type TranslationKey } from "../../lib/translations";

interface StaffUser {
  id: string;
  username: string;
  fullName: string;
  phone: string | null;
  role: RoleId;
  floorScope: "OFFICE" | "PRINTING" | "GARMENT";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface UserListResponse {
  data: StaffUser[];
  pagination: { page: number; pageSize: number; total: number };
}

type UserStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";
type FloorFilter = "" | "OFFICE" | "PRINTING" | "GARMENT";

interface UserFormValues {
  fullName: string;
  username: string;
  phone: string;
  role: RoleId;
  password: string;
  confirmPassword: string;
  isActive: boolean;
}

const PAGE_SIZE = 20;

// Keep the manager's account-creation choices aligned with the API role hierarchy.
const firstManagerRoleOptions: RoleId[] = [
  "DESIGNER",
  "ACCOUNTANT",
  "PRINT_LEAD",
  "PRINT_OPERATOR",
  "GARMENT_LEAD",
  "GARMENT_OPERATOR",
];

// Derive the floor label from the selected role; users cannot choose an arbitrary floor.
const floorByRole: Record<RoleId, StaffUser["floorScope"]> = {
  FIRST_MANAGER: "OFFICE",
  SECOND_MANAGER: "OFFICE",
  DESIGNER: "OFFICE",
  ACCOUNTANT: "OFFICE",
  PRINT_LEAD: "PRINTING",
  PRINT_OPERATOR: "PRINTING",
  GARMENT_LEAD: "GARMENT",
  GARMENT_OPERATOR: "GARMENT",
  SYSTEM_ADMIN: "OFFICE",
};

// Translate persisted role IDs only for presentation; API values remain unchanged.
const roleLabelKeys: Record<RoleId, TranslationKey> = {
  FIRST_MANAGER: "roleFirstManager",
  SECOND_MANAGER: "roleSecondManager",
  DESIGNER: "roleDesigner",
  ACCOUNTANT: "roleAccountant",
  PRINT_LEAD: "rolePrintLead",
  PRINT_OPERATOR: "rolePrintOperator",
  GARMENT_LEAD: "roleGarmentLead",
  GARMENT_OPERATOR: "roleGarmentOperator",
  SYSTEM_ADMIN: "roleSystemAdmin",
};

function emptyForm(defaultRole: RoleId): UserFormValues {
  return {
    fullName: "",
    username: "",
    phone: "",
    role: defaultRole,
    password: "",
    confirmPassword: "",
    isActive: true,
  };
}

// Match the server's password policy before sending the request.
function meetsPasswordPolicy(value: string): boolean {
  return value.length >= 14 && value.length <= 128 &&
    /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}

// Accept the Ethiopian mobile formats supported by the server normalizer.
function looksLikeValidPhone(value: string): boolean {
  const compact = value.replace(/[\s().-]/g, "");
  return /^(?:0[79]\d{8}|\+?251[79]\d{8}|[79]\d{8}|\+[1-9]\d{7,14})$/.test(compact);
}

export function UserManagementPage({ language }: { language: Language }) {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const text = (key: TranslationKey) => translate(language, key);
  const canCreate = user?.permissions.includes("users:create") ?? false;
  const canUpdate = user?.permissions.includes("users:update") ?? false;
  const canDeactivate = user?.permissions.includes("users:deactivate") ?? false;
  const roleOptions = user?.role === "SYSTEM_ADMIN" ? [...roleIds] : firstManagerRoleOptions;
  const defaultRole: RoleId = "PRINT_OPERATOR";

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleId | "">("");
  const [floorFilter, setFloorFilter] = useState<FloorFilter>("");
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>("ACTIVE");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<UserFormValues>(() => emptyForm(defaultRole));
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Query only the page and filters currently selected by the manager.
  const usersQuery = useQuery({
    queryKey: ["users", search, roleFilter, floorFilter, statusFilter, page],
    queryFn: () => {
      const parameters = new URLSearchParams({
        page: String(page),
        pageSize: String(PAGE_SIZE),
        status: statusFilter,
      });
      if (search) parameters.set("search", search);
      if (roleFilter) parameters.set("role", roleFilter);
      if (floorFilter) parameters.set("floorScope", floorFilter);
      return apiClient.request<UserListResponse>(`/users?${parameters.toString()}`);
    },
  });

  // Send one validated create or update request and refresh the staff directory.
  const saveMutation = useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: Record<string, unknown> }) => (
      id
        ? apiClient.request<{ data: StaffUser }>(`/users/${id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
          })
        : apiClient.request<{ data: StaffUser }>("/users", {
            method: "POST",
            body: JSON.stringify(body),
          })
    ),
    onSuccess: async (_result, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      setFormOpen(false);
      setEditingId(null);
      setForm(emptyForm(defaultRole));
      setValidationMessage(null);
      const msg = text(variables.id ? "accountUpdated" : "accountCreated");
      setSuccessMessage(msg);
      showSuccessToast(msg);
    },
  });

  // Open a clean create form with the first role that this manager may assign.
  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm(defaultRole));
    setValidationMessage(null);
    saveMutation.reset();
    setSuccessMessage(null);
    setFormOpen(true);
  }

  // Populate the same form for a permitted staff account edit.
  function openEditForm(staff: StaffUser) {
    setEditingId(staff.id);
    setForm({
      fullName: staff.fullName,
      username: staff.username,
      phone: staff.phone ?? "",
      role: staff.role,
      password: "",
      confirmPassword: "",
      isActive: staff.isActive,
    });
    setValidationMessage(null);
    saveMutation.reset();
    setSuccessMessage(null);
    setFormOpen(true);
  }

  // Submit search explicitly so the list does not refetch on every keystroke.
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  // Validate local form constraints before the backend performs authoritative checks.
  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationMessage(null);
    setSuccessMessage(null);

    if (form.fullName.trim().length < 2 || /[\u0000-\u001F\u007F]/.test(form.fullName)) {
      setValidationMessage(text("fullName") + ": enter 2–160 valid characters.");
      return;
    }
    if (form.phone.trim() && !looksLikeValidPhone(form.phone.trim())) {
      setValidationMessage(text("invalidPhoneError"));
      return;
    }

    if (!editingId) {
      const normalizedUsername = form.username.trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9._-]{1,62}[a-z0-9]$/.test(normalizedUsername)) {
        setValidationMessage(text("usernameFormatError"));
        return;
      }
      if (!meetsPasswordPolicy(form.password)) {
        setValidationMessage(text("passwordPolicyError"));
        return;
      }
      if (form.password !== form.confirmPassword) {
        setValidationMessage(text("passwordMismatch"));
        return;
      }
    }

    if (editingId) {
      if (form.password && (!meetsPasswordPolicy(form.password) || form.password !== form.confirmPassword)) {
        setValidationMessage(
          meetsPasswordPolicy(form.password) ? text("passwordMismatch") : text("passwordPolicyError"),
        );
        return;
      }
      const selectedUser = usersQuery.data?.data.find((staff) => staff.id === editingId);
      if (selectedUser?.isActive && !form.isActive && !window.confirm(text("confirmDeactivateUser"))) {
        return;
      }
      // Never send an arbitrary floor value; the backend derives it from the role.
      saveMutation.mutate({
        id: editingId,
        body: {
          fullName: form.fullName.trim(),
          phone: form.phone.trim() || null,
          role: form.role,
          isActive: form.isActive,
          ...(form.password ? { password: form.password } : {}),
        },
      });
      return;
    }

    // The initial password is hashed by the API and is never returned in the response.
    saveMutation.mutate({
      id: null,
      body: {
        fullName: form.fullName.trim(),
        username: form.username.trim().toLowerCase(),
        phone: form.phone.trim() || null,
        role: form.role,
        password: form.password,
      },
    });
  }

  const queryError = usersQuery.error instanceof ApiError
    ? usersQuery.error.message
    : usersQuery.error
      ? text("loadFailed")
      : null;
  // Translate the most common business-rule rejections without hiding other API diagnostics.
  const mutationError = saveMutation.error instanceof ApiError
    ? ({
        USER_IDENTIFIER_CONFLICT: text("userIdentifierConflict"),
        USER_HAS_ACTIVE_WORK: text("userHasActiveWork"),
        USER_ROLE_ASSIGNMENT_DENIED: text("userRoleAssignmentDenied"),
        USER_MANAGEMENT_SCOPE_DENIED: text("userManagementScopeDenied"),
        LAST_SYSTEM_ADMIN: text("lastSystemAdminProtected"),
        SELF_ACCOUNT_PROTECTED: text("selfAccountWarning"),
      } as Record<string, string>)[saveMutation.error.code] ?? saveMutation.error.message
    : saveMutation.error
      ? text("apiUnavailable")
      : null;
  const totalPages = Math.max(1, Math.ceil((usersQuery.data?.pagination.total ?? 0) / PAGE_SIZE));
  const selectedFloor = floorByRole[form.role];
  const editingSelf = editingId === user?.id;

  return (
    <div className="page-stack user-management-page">
      <PageHeader
        eyebrow={text("managementGroup")}
        title={text("userManagement")}
        subtitle={text("userManagementDescription")}
        primaryAction={
          canCreate ? (
            <button className="primary-button" type="button" onClick={openCreateForm}>
              <Plus size={17} aria-hidden="true" /> {text("createUser")}
            </button>
          ) : undefined
        }
      />

      <ActionDrawer
        open={formOpen}
        title={text(editingId ? "editUser" : "createUser")}
        subtitle={text(editingId ? "editUserHelp" : "createUserHelp")}
        closeLabel={text("closeDialog")}
        onClose={() => {
          setFormOpen(false);
          setEditingId(null);
          saveMutation.reset();
          setValidationMessage(null);
        }}
      >
        <form className="data-form" onSubmit={submitForm}>
          <div className="form-grid">
            <label>
              <span>{text("fullName")}</span>
              <input required minLength={2} maxLength={160} autoComplete="name" value={form.fullName} onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))} />
            </label>
            <label>
              <span>{text("username")}</span>
              <input required minLength={3} maxLength={64} disabled={Boolean(editingId)} autoComplete="username" value={form.username} onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))} />
            </label>
            <label>
              <span>{text("phone")}</span>
              <input type="tel" maxLength={32} autoComplete="tel" placeholder="09XXXXXXXX / +2519XXXXXXXX" value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} />
            </label>
            <label>
              <span>{text("role")}</span>
              <select required disabled={editingSelf} value={form.role} onChange={(event) => setForm((current) => ({ ...current, role: event.target.value as RoleId }))}>
                {roleOptions.map((role) => <option key={role} value={role}>{text(roleLabelKeys[role])}</option>)}
              </select>
            </label>
            <label>
              <span>{text("assignedFloor")}</span>
              <input value={text(selectedFloor === "OFFICE" ? "office" : selectedFloor === "PRINTING" ? "printing" : "garment")} readOnly aria-readonly="true" />
            </label>
            <label>
              <span>{editingId ? text("newPassword") : text("initialPassword")}</span>
              <input
                required={!editingId}
                type="password"
                minLength={14}
                maxLength={128}
                autoComplete="new-password"
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
              />
            </label>
            <label>
              <span>{text("confirmPassword")}</span>
              <input
                required={!editingId || Boolean(form.password)}
                type="password"
                minLength={14}
                maxLength={128}
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={(event) => setForm((current) => ({ ...current, confirmPassword: event.target.value }))}
              />
            </label>
          </div>
          <p className="form-note">{text("passwordRequirements")}</p>
          <p className="form-note">{text("roleFloorHelp")}</p>
          {editingId && (
            <label className="user-active-toggle">
              <input type="checkbox" checked={form.isActive} disabled={editingSelf || !canDeactivate} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} />
              <span>{text("accountStatus")}: {text(form.isActive ? "active" : "inactive")}</span>
            </label>
          )}
          {editingSelf && <p className="form-note">{text("selfAccountWarning")}</p>}
          {mutationError && <p className="inline-error" role="alert">{mutationError}</p>}
          {validationMessage && <p className="inline-error" role="alert">{validationMessage}</p>}
          <div className="form-actions">
            <button className="secondary-button" type="button" onClick={() => { setFormOpen(false); setEditingId(null); saveMutation.reset(); setValidationMessage(null); }}>{text("cancel")}</button>
            <button className="primary-button" type="submit" disabled={saveMutation.isPending || (Boolean(editingId) && !canUpdate)}>
              {saveMutation.isPending ? text("saving") : text(editingId ? "updateAccount" : "createAccount")}
            </button>
          </div>
        </form>
      </ActionDrawer>

      <section className="content-card user-management-card">
        <div className="card-heading">
          <div>
            <h3>{text("staffAccounts")}</h3>
            <p>{text("staffAccountsHelp")}</p>
          </div>
          <span className="user-count"><UserCog size={15} aria-hidden="true" />{usersQuery.data?.pagination.total ?? 0}</span>
        </div>

        <form className="users-filter-form" onSubmit={submitSearch}>
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">{text("searchUsers")}</span>
            <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder={text("searchUsers")} />
          </label>
          <label>
            <span className="sr-only">{text("allRoles")}</span>
            <select value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value as RoleId | ""); setPage(1); }}>
              <option value="">{text("allRoles")}</option>
              {roleOptions.map((role) => <option key={role} value={role}>{text(roleLabelKeys[role])}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">{text("allFloors")}</span>
            <select value={floorFilter} onChange={(event) => { setFloorFilter(event.target.value as FloorFilter); setPage(1); }}>
              <option value="">{text("allFloors")}</option>
              <option value="OFFICE">{text("office")}</option>
              <option value="PRINTING">{text("printing")}</option>
              <option value="GARMENT">{text("garment")}</option>
            </select>
          </label>
          <label>
            <span className="sr-only">{text("accountStatus")}</span>
            <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as UserStatusFilter); setPage(1); }}>
              <option value="ACTIVE">{text("active")}</option>
              <option value="INACTIVE">{text("inactive")}</option>
              <option value="ALL">{text("allUsers")}</option>
            </select>
          </label>
          <button className="secondary-button" type="submit">{text("search")}</button>
        </form>

        {successMessage && <p className="user-success-message" role="status"><Check size={15} />{successMessage}</p>}

        {usersQuery.isPending ? (
          <p className="state-message">{text("loading")}</p>
        ) : queryError ? (
          <div className="state-message state-error" role="alert">
            <p>{queryError}</p>
            <button className="secondary-button" type="button" onClick={() => void usersQuery.refetch()}>{text("retry")}</button>
          </div>
        ) : usersQuery.data?.data.length ? (
          <>
            <div className="table-scroll desktop-table-wrap">
              <table className="data-table user-table">
                <thead>
                  <tr>
                    <th>{text("fullName")}</th>
                    <th>{text("role")}</th>
                    <th>{text("assignedFloor")}</th>
                    <th>{text("accountStatus")}</th>
                    {canUpdate && <th>{text("actions")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {usersQuery.data.data.map((staff) => (
                    <tr key={staff.id}>
                      <td className="user-name-cell">
                        <strong>{staff.fullName}</strong>
                        <small className="table-subline"><code>{staff.username}</code>{staff.phone ? ` · ${staff.phone}` : ""}</small>
                      </td>
                      <td>{text(roleLabelKeys[staff.role])}</td>
                      <td>{text(staff.floorScope === "OFFICE" ? "office" : staff.floorScope === "PRINTING" ? "printing" : "garment")}</td>
                      <td>
                        <StatusBadge
                          label={text(staff.isActive ? "active" : "inactive")}
                          tone={staff.isActive ? "emerald" : "neutral"}
                          icon={staff.isActive ? "done" : "none"}
                        />
                      </td>
                      {canUpdate && (
                        <td>
                          <button className="user-edit-button" type="button" onClick={() => openEditForm(staff)}>
                            <Edit3 size={14} aria-hidden="true" />{text("editUser")}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-summary-list">
              {usersQuery.data.data.map((staff) => (
                <article className="mobile-summary-card" key={`mobile-staff-${staff.id}`}>
                  <div className="mobile-summary-top">
                    <div>
                      <strong>{staff.fullName}</strong>
                      <small className="table-subline">@{staff.username}{staff.phone ? ` · ${staff.phone}` : ""}</small>
                    </div>
                    <StatusBadge
                      label={text(staff.isActive ? "active" : "inactive")}
                      tone={staff.isActive ? "emerald" : "neutral"}
                    />
                  </div>
                  <div className="mobile-summary-meta">
                    <span>{text(roleLabelKeys[staff.role])}</span>
                    <span>{text(staff.floorScope === "OFFICE" ? "office" : staff.floorScope === "PRINTING" ? "printing" : "garment")}</span>
                  </div>
                  {canUpdate && (
                    <button className="secondary-button" type="button" onClick={() => openEditForm(staff)}>
                      <Edit3 size={14} aria-hidden="true" /> {text("editUser")}
                    </button>
                  )}
                </article>
              ))}
            </div>
            <div className="pagination-row">
              <span>{text("pageOf").replace("{page}", String(page)).replace("{total}", String(totalPages))}</span>
              <div>
                <button className="secondary-button" type="button" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
                  <ChevronLeft size={15} />{text("previous")}
                </button>
                <button className="secondary-button" type="button" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>
                  {text("next")}<ChevronRight size={15} />
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="state-message">{text("noUsers")}</p>
        )}
      </section>

      <p className="form-note user-management-note">{text("noAccountDeletion")}</p>
    </div>
  );
}
