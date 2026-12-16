import { useEffect, useState, type FormEvent } from "react";
import { useSession } from "../../auth/SessionContext";
import { ApiError, apiClient } from "../../lib/api";
import { translate, type Language } from "../../lib/translations";

const roleTranslationKey: Record<NonNullable<ReturnType<typeof useSession>["user"]>["role"], Parameters<typeof translate>[1]> = {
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

export function ProfilePage({ language }: { language: Language }) {
  const { user, refreshUser } = useSession();
  const text = (key: Parameters<typeof translate>[1]) => translate(language, key);
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Refresh visible profile values after session restore or server-side profile updates.
  useEffect(() => {
    setFullName(user?.fullName ?? "");
    setPhone(user?.phone ?? "");
  }, [user?.id, user?.fullName, user?.phone]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProfileError("");
    setProfileMessage("");
    setSavingProfile(true);
    try {
      await apiClient.request<{ user: typeof user }>("/auth/me", {
        method: "PUT",
        body: JSON.stringify({ fullName, phone: phone.trim() || null }),
      });
      await refreshUser();
      setProfileMessage(text("profileUpdated"));
    } catch (error) {
      setProfileError(error instanceof ApiError ? error.message : text("saveFailed"));
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (newPassword !== confirmPassword) {
      setPasswordError(text("passwordMismatch"));
      return;
    }
    setSavingPassword(true);
    try {
      await apiClient.request("/auth/me/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage(text("passwordChanged"));
    } catch (error) {
      setPasswordError(error instanceof ApiError ? error.message : text("saveFailed"));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="page-stack account-page">
      <div className="page-heading-row">
        <div>
          <p className="page-eyebrow">{text("accountInformation")}</p>
          <h2>{text("myProfile")}</h2>
          <p>{text("profileDescription")}</p>
        </div>
      </div>

      <section className="content-card account-summary-card">
        <div className="account-avatar">{user?.fullName.charAt(0).toUpperCase()}</div>
        <div className="account-summary-copy">
          <h3>{user?.fullName}</h3>
          <p>{user?.username}</p>
          <div className="account-summary-meta">
            <span>{user ? text(roleTranslationKey[user.role]) : ""}</span>
            <span>{user?.floorScope === "PRINTING" ? text("largeFormat") : user?.floorScope === "GARMENT" ? text("garment") : text("office")}</span>
          </div>
        </div>
      </section>

      <section className="content-card account-form-card">
        <div className="card-heading">
          <div>
            <p className="page-eyebrow">{text("profileInformation")}</p>
            <h3>{text("changePersonalDetails")}</h3>
          </div>
        </div>
        <form className="form-grid account-form" onSubmit={(event) => void saveProfile(event)}>
          <label>
            <span>{text("fullName")}</span>
            <input value={fullName} onChange={(event) => setFullName(event.target.value)} minLength={2} maxLength={160} required />
          </label>
          <label>
            <span>{text("username")}</span>
            <input value={user?.username ?? ""} readOnly disabled />
            <small>{text("usernameReadOnly")}</small>
          </label>
          <label>
            <span>{text("phoneNumber")}</span>
            <input value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={32} placeholder="09XXXXXXXX" />
          </label>
          <label>
            <span>{text("currentRole")}</span>
            <input value={user ? text(roleTranslationKey[user.role]) : ""} readOnly disabled />
          </label>
          <label>
            <span>{text("assignedFloor")}</span>
            <input value={user?.floorScope === "PRINTING" ? text("largeFormat") : user?.floorScope === "GARMENT" ? text("garment") : text("office")} readOnly disabled />
          </label>
          {profileError && <p className="form-feedback error" role="alert">{profileError}</p>}
          {profileMessage && <p className="form-feedback success" role="status">{profileMessage}</p>}
          <div className="form-actions">
            <button className="primary-button" type="submit" disabled={savingProfile || !fullName.trim()}>
              {savingProfile ? text("saving") : text("saveProfile")}
            </button>
          </div>
        </form>
      </section>

      <section className="content-card account-form-card">
        <div className="card-heading">
          <div>
            <p className="page-eyebrow">{text("security")}</p>
            <h3>{text("changePassword")}</h3>
            <p>{text("passwordRequirements")}</p>
          </div>
        </div>
        <form className="form-grid account-form" onSubmit={(event) => void changePassword(event)}>
          <label>
            <span>{text("currentPassword")}</span>
            <input type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
          </label>
          <label>
            <span>{text("newPassword")}</span>
            <input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={14} required />
          </label>
          <label>
            <span>{text("confirmPassword")}</span>
            <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={14} required />
          </label>
          {passwordError && <p className="form-feedback error" role="alert">{passwordError}</p>}
          {passwordMessage && <p className="form-feedback success" role="status">{passwordMessage}</p>}
          <div className="form-actions">
            <button className="primary-button" type="submit" disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}>
              {savingPassword ? text("saving") : text("changePassword")}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
