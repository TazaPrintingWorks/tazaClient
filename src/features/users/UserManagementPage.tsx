import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Edit3, Eye, Plus, Search, ShieldCheck, UserCheck, UserCog, Users, UserX, X } from "lucide-react";
import { useSession } from "../../auth/SessionContext";
import { PageHeader } from "../../components/ui/PageHeader";
import { PaginationBar } from "../../components/ui/PaginationBar";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { showSuccessToast } from "../../components/ui/ToastProvider";
import { ApiError, apiClient } from "../../lib/api";
import { formatDateForUser } from "../../lib/dateFormat";
import { roleIds, type RoleId } from "../../lib/roles";
import { translate, type Language, type TranslationKey } from "../../lib/translations";

type StaffAccountStatus = "ACTIVE" | "DEACTIVE" | "ONBOARD";

interface StaffUser {
  id: string;
  username: string;
  fullName: string;
  phone: string | null;
  role: RoleId;
  floorScope: "OFFICE" | "PRINTING" | "GARMENT";
  accountStatus?: StaffAccountStatus;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface UserListResponse {
  data: StaffUser[];
  pagination: { page: number; pageSize: number; total: number };
  counts?: {
    total: number;
    active: number;
    onboarded: number;
    suspended: number;
  };
}

type UserStatusFilter = "ALL" | "ACTIVE" | "DEACTIVE" | "ONBOARD";
type FloorFilter = "" | "OFFICE" | "PRINTING" | "GARMENT";

interface UserFormValues {
  fullName: string;
  username: string;
  phone: string;
  role: RoleId;
  password: string;
  confirmPassword: string;
  accountStatus: StaffAccountStatus;
}

const PAGE_SIZE = 20;

const firstManagerRoleOptions: RoleId[] = [
  "DESIGNER",
  "ACCOUNTANT",
  "PRINT_LEAD",
  "PRINT_OPERATOR",
  "GARMENT_LEAD",
  "GARMENT_OPERATOR",
];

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

function resolveStaffStatus(staff: StaffUser): StaffAccountStatus {
  if (staff.accountStatus) return staff.accountStatus;
  return staff.isActive ? "ACTIVE" : "DEACTIVE";
}

function emptyForm(defaultRole: RoleId): UserFormValues {
  return {
    fullName: "",
    username: "",
    phone: "",
    role: defaultRole,
    password: "",
    confirmPassword: "",
    accountStatus: "ACTIVE",
  };
}

function meetsPasswordPolicy(value: string): boolean {
  return value.length >= 14 && value.length <= 128 &&
    /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}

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
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>("ALL");
  const [page, setPage] = useState(1);

  // Separate focused modal states: Create/Edit modal, View modal, Update Status modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<UserFormValues>(() => emptyForm(defaultRole));
  const [viewingStaff, setViewingStaff] = useState<StaffUser | null>(null);
  const [statusTarget, setStatusTarget] = useState<StaffUser | null>(null);
  const [nextStatusValue, setNextStatusValue] = useState<StaffAccountStatus>("ACTIVE");
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
      setStatusTarget(null);
      setEditingId(null);
      setForm(emptyForm(defaultRole));
      setValidationMessage(null);
      const msg = text(variables.id ? "accountUpdated" : "accountCreated");
      setSuccessMessage(msg);
      showSuccessToast(msg);
    },
  });

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm(defaultRole));
    setValidationMessage(null);
    saveMutation.reset();
    setSuccessMessage(null);
    setFormOpen(true);
  }

  function openEditForm(staff: StaffUser) {
    setEditingId(staff.id);
    setForm({
      fullName: staff.fullName,
      username: staff.username,
      phone: staff.phone ?? "",
      role: staff.role,
      password: "",
      confirmPassword: "",
      accountStatus: resolveStaffStatus(staff),
    });
    setValidationMessage(null);
    saveMutation.reset();
    setSuccessMessage(null);
    setFormOpen(true);
  }

  function openStatusModal(staff: StaffUser) {
    setStatusTarget(staff);
    setNextStatusValue(resolveStaffStatus(staff));
    saveMutation.reset();
    setValidationMessage(null);
    setSuccessMessage(null);
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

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
      saveMutation.mutate({
        id: null,
        body: {
          fullName: form.fullName.trim(),
          username: normalizedUsername,
          phone: form.phone.trim() || null,
          role: form.role,
          accountStatus: form.accountStatus,
          password: form.password,
        },
      });
      return;
    }

    if (form.password && (!meetsPasswordPolicy(form.password) || form.password !== form.confirmPassword)) {
      setValidationMessage(
        meetsPasswordPolicy(form.password) ? text("passwordMismatch") : text("passwordPolicyError"),
      );
      return;
    }
    saveMutation.mutate({
      id: editingId,
      body: {
        fullName: form.fullName.trim(),
        phone: form.phone.trim() || null,
        role: form.role,
        accountStatus: form.accountStatus,
        isActive: form.accountStatus !== "DEACTIVE",
        ...(form.password ? { password: form.password } : {}),
      },
    });
  }

  function submitStatusUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!statusTarget) return;
    saveMutation.mutate({
      id: statusTarget.id,
      body: {
        accountStatus: nextStatusValue,
        isActive: nextStatusValue !== "DEACTIVE",
      },
    });
  }

  const queryError = usersQuery.error instanceof ApiError
    ? usersQuery.error.message
    : usersQuery.error
      ? text("loadFailed")
      : null;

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
  const staffCounts = usersQuery.data?.counts ?? {
    total: usersQuery.data?.pagination.total ?? 0,
    active: (usersQuery.data?.data ?? []).filter((s) => resolveStaffStatus(s) === "ACTIVE").length,
    onboarded: (usersQuery.data?.data ?? []).filter((s) => resolveStaffStatus(s) === "ONBOARD").length,
    suspended: (usersQuery.data?.data ?? []).filter((s) => resolveStaffStatus(s) === "DEACTIVE").length,
  };

  function statusBadgeProps(status: StaffAccountStatus): { label: string; tone: "emerald" | "amber" | "crimson"; icon: "done" | "clock" | "blocked" } {
    if (status === "ONBOARD") {
      return { label: text("statusOnboardOption"), tone: "amber", icon: "clock" };
    }
    if (status === "DEACTIVE") {
      return { label: text("statusDeactiveOption"), tone: "crimson", icon: "blocked" };
    }
    return { label: text("statusActiveOption"), tone: "emerald", icon: "done" };
  }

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

      <section className="dashboard-kpi-grid" aria-label={text("staffAccounts")}>
        <article className="content-card dashboard-kpi-card">
          <span className="dashboard-card-icon"><Users size={17} aria-hidden="true" /></span>
          <div>
            <span>{text("totalStaffCount")}</span>
            <strong>{staffCounts.total}</strong>
          </div>
        </article>
        <article className="content-card dashboard-kpi-card">
          <span className="dashboard-card-icon"><ShieldCheck size={17} aria-hidden="true" /></span>
          <div>
            <span>{text("activeStaffCount")}</span>
            <strong>{staffCounts.active}</strong>
          </div>
        </article>
        <article className="content-card dashboard-kpi-card">
          <span className="dashboard-card-icon"><UserCheck size={17} aria-hidden="true" /></span>
          <div>
            <span>{text("onboardedStaffCount")}</span>
            <strong>{staffCounts.onboarded}</strong>
          </div>
        </article>
        <article className="content-card dashboard-kpi-card">
          <span className="dashboard-card-icon"><UserX size={17} aria-hidden="true" /></span>
          <div>
            <span>{text("suspendedStaffCount")}</span>
            <strong>{staffCounts.suspended}</strong>
          </div>
        </article>
      </section>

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
              <option value="ALL">{text("allUsers")}</option>
              <option value="ACTIVE">{text("statusActiveOption")}</option>
              <option value="ONBOARD">{text("statusOnboardOption")}</option>
              <option value="DEACTIVE">{text("statusDeactiveOption")}</option>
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
                    <th>{text("actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {usersQuery.data.data.map((staff) => {
                    const statusVal = resolveStaffStatus(staff);
                    const badge = statusBadgeProps(statusVal);
                    return (
                      <tr key={staff.id}>
                        <td className="user-name-cell">
                          <strong>{staff.fullName}</strong>
                          <small className="table-subline"><code>{staff.username}</code>{staff.phone ? ` · ${staff.phone}` : ""}</small>
                        </td>
                        <td>{text(roleLabelKeys[staff.role])}</td>
                        <td>{text(staff.floorScope === "OFFICE" ? "office" : staff.floorScope === "PRINTING" ? "printing" : "garment")}</td>
                        <td>
                          <StatusBadge
                            label={badge.label}
                            tone={badge.tone}
                            icon={badge.icon}
                          />
                        </td>
                        <td>
                          <div className="user-icon-actions">
                            <button
                              type="button"
                              className="secondary-button user-icon-btn"
                              title={text("viewStaffDetails")}
                              aria-label={`${text("viewStaffDetails")}: ${staff.fullName}`}
                              onClick={() => setViewingStaff(staff)}
                            >
                              <Eye size={15} aria-hidden="true" />
                            </button>
                            {canUpdate && (
                              <>
                                <button
                                  type="button"
                                  className="secondary-button user-icon-btn"
                                  title={text("editUser")}
                                  aria-label={`${text("editUser")}: ${staff.fullName}`}
                                  onClick={() => openEditForm(staff)}
                                >
                                  <Edit3 size={15} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  className="secondary-button user-icon-btn"
                                  title={text("updateStaffStatus")}
                                  aria-label={`${text("updateStaffStatus")}: ${staff.fullName}`}
                                  onClick={() => openStatusModal(staff)}
                                >
                                  <UserCheck size={15} aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar language={language} page={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        ) : (
          <p className="state-message">{text("noUsers")}</p>
        )}
      </section>

      <p className="form-note user-management-note">{text("noAccountDeletion")}</p>

      {/* View Staff Modal */}
      {viewingStaff && (
        <div
          className="ui-drawer-backdrop ui-confirm-backdrop action-alert-backdrop-layer"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setViewingStaff(null);
          }}
        >
          <section className="ui-confirm-card action-alert-confirm-card" role="dialog" aria-modal="true" aria-label={text("viewStaffDetails")}>
            <header className="ui-drawer-header">
              <div>
                <h3>{viewingStaff.fullName}</h3>
                <p>@{viewingStaff.username}</p>
              </div>
              <button type="button" className="secondary-button ui-drawer-close" onClick={() => setViewingStaff(null)} aria-label={text("closeDialog")}>
                <X size={16} aria-hidden="true" />
              </button>
            </header>
            <div className="ui-confirm-description">
              <dl className="financial-list">
                <div><dt>{text("role")}</dt><dd>{text(roleLabelKeys[viewingStaff.role])}</dd></div>
                <div><dt>{text("assignedFloor")}</dt><dd>{text(viewingStaff.floorScope === "OFFICE" ? "office" : viewingStaff.floorScope === "PRINTING" ? "printing" : "garment")}</dd></div>
                <div><dt>{text("phone")}</dt><dd>{viewingStaff.phone ?? "—"}</dd></div>
                <div>
                  <dt>{text("accountStatus")}</dt>
                  <dd>
                    <StatusBadge
                      label={statusBadgeProps(resolveStaffStatus(viewingStaff)).label}
                      tone={statusBadgeProps(resolveStaffStatus(viewingStaff)).tone}
                    />
                  </dd>
                </div>
                <div><dt>{text("createdAtLabel")}</dt><dd>{formatDateForUser(viewingStaff.createdAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</dd></div>
                <div><dt>{text("updatedAtLabel")}</dt><dd>{formatDateForUser(viewingStaff.updatedAt, language, user?.preferences.calendarMode ?? "GREGORIAN", "dateTime")}</dd></div>
              </dl>
            </div>
            <footer className="ui-confirm-actions">
              <button type="button" className="secondary-button" onClick={() => setViewingStaff(null)}>{text("closeDialog")}</button>
            </footer>
          </section>
        </div>
      )}

      {/* Create / Edit Staff Modal */}
      {formOpen && (
        <div
          className="ui-drawer-backdrop ui-confirm-backdrop action-alert-backdrop-layer"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && !saveMutation.isPending) {
              setFormOpen(false);
              setEditingId(null);
            }
          }}
        >
          <section className="ui-confirm-card user-modal-card" role="dialog" aria-modal="true" aria-label={text(editingId ? "editUser" : "createUser")}>
            <header className="ui-drawer-header">
              <div>
                <h3>{text(editingId ? "editUser" : "createUser")}</h3>
                <p>{text(editingId ? "editUserHelp" : "createUserHelp")}</p>
              </div>
              <button
                type="button"
                className="secondary-button ui-drawer-close"
                disabled={saveMutation.isPending}
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                  saveMutation.reset();
                  setValidationMessage(null);
                }}
                aria-label={text("closeDialog")}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </header>
            <div className="ui-drawer-body">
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
                    <span>{text("accountStatus")}</span>
                    <select
                      disabled={editingSelf || !canDeactivate}
                      value={form.accountStatus}
                      onChange={(event) => setForm((current) => ({ ...current, accountStatus: event.target.value as StaffAccountStatus }))}
                    >
                      <option value="ACTIVE">{text("statusActiveOption")}</option>
                      <option value="ONBOARD">{text("statusOnboardOption")}</option>
                      <option value="DEACTIVE">{text("statusDeactiveOption")}</option>
                    </select>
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
            </div>
          </section>
        </div>
      )}

      {/* Update Staff Status Modal */}
      {statusTarget && (
        <div
          className="ui-drawer-backdrop ui-confirm-backdrop action-alert-backdrop-layer"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && !saveMutation.isPending) setStatusTarget(null);
          }}
        >
          <section className="ui-confirm-card action-alert-confirm-card" role="dialog" aria-modal="true" aria-label={text("updateStaffStatus")}>
            <header className="ui-drawer-header">
              <div>
                <h3>{text("updateStaffStatus")}</h3>
                <p>{statusTarget.fullName} (@{statusTarget.username})</p>
              </div>
              <button
                type="button"
                className="secondary-button ui-drawer-close"
                disabled={saveMutation.isPending}
                onClick={() => setStatusTarget(null)}
                aria-label={text("closeDialog")}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </header>
            <form onSubmit={submitStatusUpdate}>
              <div className="ui-confirm-description page-stack" style={{ gap: "10px" }}>
                <label className="workflow-field">
                  <span>{text("accountStatus")}</span>
                  <select
                    value={nextStatusValue}
                    disabled={statusTarget.id === user?.id}
                    onChange={(event) => setNextStatusValue(event.target.value as StaffAccountStatus)}
                  >
                    <option value="ACTIVE">{text("statusActiveOption")}</option>
                    <option value="ONBOARD">{text("statusOnboardOption")}</option>
                    <option value="DEACTIVE" disabled={!canDeactivate}>{text("statusDeactiveOption")}</option>
                  </select>
                </label>
                {statusTarget.id === user?.id && <p className="form-note">{text("selfAccountWarning")}</p>}
                {mutationError && <p className="inline-error" role="alert">{mutationError}</p>}
              </div>
              <footer className="ui-confirm-actions">
                <button type="button" className="secondary-button" disabled={saveMutation.isPending} onClick={() => setStatusTarget(null)}>{text("cancel")}</button>
                <button type="submit" className="primary-button" disabled={saveMutation.isPending || statusTarget.id === user?.id}>
                  {saveMutation.isPending ? text("saving") : text("updateStaffStatus")}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
