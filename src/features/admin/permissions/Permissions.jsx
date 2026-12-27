import { useEffect, useCallback, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconCheck, IconDeviceFloppy } from "@tabler/icons-react";
import "./Permissions.css";
import { useToast } from "../../../hooks/useToast";
import Loader from "../../../component/Loader/Loader";
import PageHeader from "@/component/pageHeader/PageHeader";
import useInitialPageLoader from "../../../hooks/useInitialPageLoader";
import {
  fetchPermissionsAsync,
  savePermissionChangesAsync,
  togglePermissionRole,
  discardChanges,
  selectPermissions,
  selectPermissionsLoading,
  selectPermissionsSaving,
  selectChangedPermissionKeys,
} from "../../../stateManagement/slices/permissions/permissionsSlice";

const ROLES = [
  { key: "admin", label: "Admin" },
  { key: "assistant", label: "Assistant" },
  { key: "store_keeper", label: "Store Keeper" },
  { key: "finance", label: "Finance" },
];

const formatName = (name) =>
  name
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export default function Permissions() {
  const { showToast } = useToast();
  const dispatch = useDispatch();
  const permissions = useSelector(selectPermissions);
  const loading = useSelector(selectPermissionsLoading);
  const pagePreloading = useInitialPageLoader();
  const saving = useSelector(selectPermissionsSaving);
  const changed = useSelector(selectChangedPermissionKeys);
  const hasDispatchedRef = useRef(false);

  useEffect(() => {
    if (hasDispatchedRef.current || permissions.length > 0) return;
    hasDispatchedRef.current = true;
    dispatch(fetchPermissionsAsync())
      .unwrap()
      .catch((msg) => showToast("error", msg || "Failed to load permissions"));
  }, [dispatch, permissions.length, showToast]);

  const handleToggle = useCallback(
    (permName, roleKey) => {
      dispatch(togglePermissionRole({ permName, roleKey }));
    },
    [dispatch],
  );

  const handleSave = () => {
    dispatch(savePermissionChangesAsync())
      .unwrap()
      .then(() => showToast("success", "Permissions updated successfully"))
      .catch((msg) => showToast("error", msg || "Failed to save permissions"));
  };

  const handleDiscard = () => {
    dispatch(discardChanges());
  };

  return (
    <div className="permissions-page page-loader-host">
      {(pagePreloading || loading) && <Loader />}
      <PageHeader
        title="Permissions"
        subtitle="Manage role-level access controls across system modules."
        breadcrumbs={[
          { label: "Home", href: "/dashboard" },
          { label: "Settings", href: "/settings" },
          "Permissions",
        ]}
        actions={
          <div className="permissions-header-actions">
            <button
              className="btn-discard-permissions"
              onClick={handleDiscard}
              disabled={saving || changed.length === 0}
            >
              Discard
            </button>
            <button
              className="btn-save-permissions"
              onClick={handleSave}
              disabled={saving || changed.length === 0}
            >
              <IconDeviceFloppy size={16} stroke={2.5} />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        }
      />

      <div className="permissions-card">
        <div className="permissions-table-wrapper">
          <table className="permissions-table">
            <thead>
              <tr>
                <th className="perm-col-name">Permission</th>
                {ROLES.map((role) => (
                  <th key={role.key} className="perm-col-role">
                    {role.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="permissions-loading" colSpan={ROLES.length + 1}>
                    <Loader inline label="Loading permissions" />
                  </td>
                </tr>
              ) : (
                permissions.map((perm) => (
                  <tr key={perm.id}>
                    <td className="perm-col-name">
                      <span className="perm-name">{formatName(perm.name)}</span>
                      {perm.description && (
                        <span className="perm-desc">{perm.description}</span>
                      )}
                    </td>
                    {ROLES.map((role) => {
                      const roleData = (perm.roles || []).find(
                        (r) => String(r.role || "").toLowerCase() === role.key,
                      );
                      const granted = roleData?.is_granted ?? false;
                      return (
                        <td key={role.key} className="perm-col-role">
                          <label className="perm-toggle">
                            <input
                              type="checkbox"
                              checked={granted}
                              onChange={() => handleToggle(perm.name, role.key)}
                            />
                            <span className="perm-toggle-track">
                              <span className="perm-toggle-thumb">
                                {granted && <IconCheck size={11} stroke={3} />}
                              </span>
                            </span>
                          </label>
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
