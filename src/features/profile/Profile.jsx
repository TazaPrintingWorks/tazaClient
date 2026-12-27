import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { IconEye, IconEyeOff, IconPhoto, IconTrash, IconUser } from "@tabler/icons-react";
import axiosInstance from "../../api/axiosInstance";
import ENDPOINTS from "../../constants/endpoints";
import { useToast } from "../../hooks/useToast";
import useAuth from "../../hooks/useAuth";
import useTranslation from "../../hooks/useTranslation";
import "./Profile.css";
import Loader from "../../component/Loader/Loader";
import ConfirmDangerModal from "../../component/confirmDangerModal/ConfirmDangerModal";
import useInitialPageLoader from "../../hooks/useInitialPageLoader";
import normalizeProfileImageUrl from "../../utils/profileImageUrl";
import {
  readAppearance,
  saveAppearance,
  DEFAULT_APPEARANCE,
  THEME_OPTIONS,
  FONT_OPTIONS,
  LANGUAGE_OPTIONS,
} from "../../utils/appearancePreferences.js";

const profileImageUrl = normalizeProfileImageUrl;

const profileSchema = yup.object({
  name: yup
    .string()
    .min(3, "Name must be at least 3 characters")
    .required("Full name is required"),
  email: yup
    .string()
    .email("Enter a valid email")
    .required("Email is required"),
  phone: yup
    .string()
    .min(7, "Phone must be at least 7 characters")
    .required("Phone is required"),
});

const passwordSchema = yup.object({
  current_password: yup.string().required("Current password is required"),
  new_password: yup
    .string()
    .min(6, "New password must be at least 6 characters")
    .required("New password is required"),
  confirm_password: yup
    .string()
    .oneOf([yup.ref("new_password")], "Passwords must match")
    .required("Please confirm your new password"),
});

export default function Profile() {
  const { user, login } = useAuth();
  const { t } = useTranslation();
  const { showToast } = useToast();
  const pagePreloading = useInitialPageLoader();
  const [profileSubmitting, setProfileSubmitting] = useState(false);
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [pictureUploading, setPictureUploading] = useState(false);
  const [deletePhotoOpen, setDeletePhotoOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const activeScope = user?.id ? String(user.id) : "guest";
  const [appearanceState, setAppearanceState] = useState(() => ({
    scope: activeScope,
    prefs: readAppearance(user?.id),
  }));
  const appearance =
    appearanceState.scope === activeScope
      ? appearanceState.prefs
      : readAppearance(user?.id);

  useEffect(() => {
    Promise.resolve().then(() => setImageError(false));
  }, [user?.profile_picture]);

  // Sync latest saved profile (including profile_picture URL) cleanly on Profile visit
  useEffect(() => {
    let active = true;
    axiosInstance
      .get(ENDPOINTS.PROFILE.BASE)
      .then((res) => {
        if (!active || !res?.data) return;
        const fresh = res.data?.user || res.data;
        const stored = JSON.parse(localStorage.getItem("user_details") || "null") || {};
        login({
          ...stored,
          user: {
            ...(stored.user || {}),
            ...fresh,
            profile_picture: profileImageUrl(fresh?.profile_picture),
          },
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const updateAppearance = (key, value) => {
    const next = saveAppearance({ ...appearance, [key]: value }, user?.id);
    setAppearanceState({ scope: activeScope, prefs: next });
  };

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm({
    resolver: yupResolver(profileSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
    },
  });

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPassword,
    formState: { errors: passwordErrors },
  } = useForm({
    resolver: yupResolver(passwordSchema),
    defaultValues: {
      current_password: "",
      new_password: "",
      confirm_password: "",
    },
  });

  // Safe tracking to ensure we only populate the form on initial load
  useEffect(() => {
    if (user) {
      resetProfile({
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
      });
    }
    // We only want to populate this once when the user data originally loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email]);

  const onProfileSubmit = (data) => {
    setProfileSubmitting(true);
    axiosInstance
      .patch(ENDPOINTS.PROFILE.UPDATE, data)
      .then((res) => {
        const updatedUser = res.data?.user || res.data;
        login({
          ...JSON.parse(localStorage.getItem("user_details")),
          user: {
            ...updatedUser,
            profile_picture: profileImageUrl(updatedUser?.profile_picture),
          },
        });
        showToast("success", "Profile updated successfully");
      })
      .catch((err) => {
        showToast("error", err.response?.data || err.message);
      })
      .finally(() => {
        setProfileSubmitting(false);
      });
  };

  const onPasswordSubmit = (data) => {
    setPasswordSubmitting(true);
    axiosInstance
      .post(ENDPOINTS.PROFILE.CHANGE_PASSWORD, {
        current_password: data.current_password,
        new_password: data.new_password,
      })
      .then(() => {
        showToast("success", "Password changed successfully");
        resetPassword();
      })
      .catch((err) => {
        showToast("error", err.response?.data || err.message);
      })
      .finally(() => {
        setPasswordSubmitting(false);
      });
  };

  const confirmDeletePicture = () => {
    if (!user?.profile_picture) return;

    setPictureUploading(true);
    axiosInstance
      .delete(ENDPOINTS.PROFILE.DELETE_PROFILE_PICTURE)
      .then((res) => {
        setImageError(false);
        setDeletePhotoOpen(false);
        const updatedUser = res.data?.user || res.data;
        login({
          ...JSON.parse(localStorage.getItem("user_details") || "{}"),
          user: { ...updatedUser, profile_picture: null },
        });
        showToast("success", "Profile picture deleted");
      })
      .catch((err) => {
        showToast("error", err.response?.data || err.message);
      })
      .finally(() => {
        setPictureUploading(false);
      });
  };

  const handlePictureChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const formData = new FormData();
    formData.append("profile_picture", file);

    setPictureUploading(true);
    axiosInstance
      .post(ENDPOINTS.PROFILE.PROFILE_PICTURE, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((res) => {
        setImageError(false);
        const updatedUser = res.data?.user || res.data;
        login({
          ...JSON.parse(localStorage.getItem("user_details") || "{}"),
          user: {
            ...updatedUser,
            profile_picture: profileImageUrl(updatedUser?.profile_picture),
          },
        });
        showToast("success", "Profile picture updated");
      })
      .catch((err) => {
        showToast("error", err.response?.data || err.message);
      })
      .finally(() => {
        setPictureUploading(false);
      });
  };

  return (
    <div className="profile-page page-loader-host">
      {pagePreloading && <Loader />}
      <div className="profile-header">
        <div>
          <h1>{t("My Profile")}</h1>
          <p>{t("Manage your account information and security")}</p>
        </div>
      </div>

      <section className="profile-section ita-appearance-section" aria-labelledby="appearance-settings-heading">
        <div className="profile-section-heading">
          <h2 id="appearance-settings-heading">{t("Appearance & accessibility")}</h2>
          <p>{t("Settings apply immediately on this browser and are saved for your account only.")}</p>
        </div>
        <div className="ita-appearance-grid">
          <label>{t("Language")} ({LANGUAGE_OPTIONS.length})
            <select value={appearance.language || "en"} onChange={e => updateAppearance("language", e.target.value)}>
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </select>
          </label>
          <label>{t("Theme")} ({THEME_OPTIONS.length})
            <select value={appearance.theme} onChange={e => updateAppearance("theme", e.target.value)}>
              {THEME_OPTIONS.map((tOpt) => (
                <option key={tOpt.value} value={tOpt.value}>{tOpt.label}</option>
              ))}
            </select>
          </label>
          <label>{t("App font")} ({FONT_OPTIONS.length})
            <select value={appearance.font} onChange={e => updateAppearance("font", e.target.value)}>
              {FONT_OPTIONS.map((f) => (
                <option key={f.value} value={f.value}>{f.label}</option>
              ))}
            </select>
          </label>
          <label>{t("Text size")} <output>{appearance.textSize}%</output>
            <input type="range" min="85" max="125" step="5" value={appearance.textSize} onChange={e => updateAppearance("textSize", Number(e.target.value))}/>
          </label>
          <label>{t("App brightness")} <output>{appearance.brightness}%</output>
            <input type="range" min="70" max="100" step="5" value={appearance.brightness} onChange={e => updateAppearance("brightness", Number(e.target.value))}/>
          </label>
        </div>
        <div className="ita-appearance-actions">
          <small>This adjusts your personal application appearance only.</small>
          <button type="button" className="pf-submit" onClick={() => {
            const saved = saveAppearance({ ...DEFAULT_APPEARANCE }, user?.id);
            setAppearanceState({ scope: activeScope, prefs: saved });
            showToast("success", "Appearance reset to defaults for your account.");
          }}>{t("Reset appearance")}</button>
        </div>
      </section>

      <div className="profile-content">
        <div className="profile-section profile-main-section">
          <div className="profile-hero">
            <div className="avatar-preview">
              {user?.profile_picture && !imageError ? (
                <img
                  src={user.profile_picture}
                  alt="User profile"
                  onError={() => setImageError(true)}
                />
              ) : (
                <IconUser size={48} />
              )}
            </div>
            <div className="profile-hero-copy">
              <strong>{user?.name || "User"}</strong>
              <span>{user?.role?.replace(/_/g, " ") || ""}</span>
              <div className="profile-picture-actions">
                <label className="picture-upload-btn">
                  <IconPhoto size={17} />
                  <span>
                    {pictureUploading ? "Uploading..." : "Change Photo"}
                  </span>
                  <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePictureChange}
                  disabled={pictureUploading}
                    hidden
                  />
                </label>
                {user?.profile_picture && (
                  <button
                    type="button"
                    className="picture-delete-btn"
                    onClick={() => setDeletePhotoOpen(true)}
                    disabled={pictureUploading}
                    title="Delete profile photo"
                  >
                    <IconTrash size={17} />
                    <span>Delete Photo</span>
                  </button>
                )}
              </div>
            </div>
          </div>
          <div className="profile-section-heading">
            <h2>Personal Information</h2>
            <p>Update the details used across the system.</p>
          </div>
          <form
            onSubmit={handleProfileSubmit(onProfileSubmit)}
            className="profile-form"
            noValidate
          >
            <div className="pf-group">
              <label className="pf-label">Full Name</label>
              <input
                className={`pf-input ${profileErrors.name ? "pf-input--error" : ""}`}
                placeholder="e.g. John Doe"
                {...registerProfile("name")}
              />
              {profileErrors.name && (
                <span className="pf-error">{profileErrors.name.message}</span>
              )}
            </div>

            <div className="pf-group">
              <label className="pf-label">Email / Username</label>
              <input
                className={`pf-input ${profileErrors.email ? "pf-input--error" : ""}`}
                placeholder="e.g. john@example.com"
                type="email"
                {...registerProfile("email")}
              />
              {profileErrors.email && (
                <span className="pf-error">{profileErrors.email.message}</span>
              )}
            </div>

            <div className="pf-group">
              <label className="pf-label">Phone</label>
              <input
                className={`pf-input ${profileErrors.phone ? "pf-input--error" : ""}`}
                placeholder="e.g. +1234567890"
                type="tel"
                {...registerProfile("phone")}
              />
              {profileErrors.phone && (
                <span className="pf-error">{profileErrors.phone.message}</span>
              )}
            </div>

            <div className="pf-group">
              <label className="pf-label">Role</label>
              <input
                className="pf-input"
                value={user?.role?.replace("_", " ") || ""}
                disabled
              />
            </div>

            <button
              type="submit"
              className="pf-submit"
              disabled={profileSubmitting}
            >
              {profileSubmitting ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </div>

        <div className="profile-section">
          <h2>Change Password</h2>
          <form
            onSubmit={handlePasswordSubmit(onPasswordSubmit)}
            className="profile-form"
            noValidate
          >
            <div className="pf-group">
              <label className="pf-label">Current Password</label>
              <div className="pf-password-wrapper">
                <input
                  className={`pf-input pf-password-input ${passwordErrors.current_password ? "pf-input--error" : ""}`}
                  placeholder="Enter current password"
                  type={showCurrent ? "text" : "password"}
                  {...registerPassword("current_password")}
                />
                <button
                  type="button"
                  className="pf-password-toggle"
                  onClick={() => setShowCurrent((v) => !v)}
                  tabIndex={-1}
                >
                  {showCurrent ? (
                    <IconEyeOff size={16} />
                  ) : (
                    <IconEye size={16} />
                  )}
                </button>
              </div>
              {passwordErrors.current_password && (
                <span className="pf-error">
                  {passwordErrors.current_password.message}
                </span>
              )}
            </div>

            <div className="pf-group">
              <label className="pf-label">New Password</label>
              <div className="pf-password-wrapper">
                <input
                  className={`pf-input pf-password-input ${passwordErrors.new_password ? "pf-input--error" : ""}`}
                  placeholder="Enter new password"
                  type={showNew ? "text" : "password"}
                  {...registerPassword("new_password")}
                />
                <button
                  type="button"
                  className="pf-password-toggle"
                  onClick={() => setShowNew((v) => !v)}
                  tabIndex={-1}
                >
                  {showNew ? <IconEyeOff size={16} /> : <IconEye size={16} />}
                </button>
              </div>
              {passwordErrors.new_password && (
                <span className="pf-error">
                  {passwordErrors.new_password.message}
                </span>
              )}
            </div>

            <div className="pf-group">
              <label className="pf-label">Confirm New Password</label>
              <div className="pf-password-wrapper">
                <input
                  className={`pf-input pf-password-input ${passwordErrors.confirm_password ? "pf-input--error" : ""}`}
                  placeholder="Confirm new password"
                  type={showConfirm ? "text" : "password"}
                  {...registerPassword("confirm_password")}
                />
                <button
                  type="button"
                  className="pf-password-toggle"
                  onClick={() => setShowConfirm((v) => !v)}
                  tabIndex={-1}
                >
                  {showConfirm ? (
                    <IconEyeOff size={16} />
                  ) : (
                    <IconEye size={16} />
                  )}
                </button>
              </div>
              {passwordErrors.confirm_password && (
                <span className="pf-error">
                  {passwordErrors.confirm_password.message}
                </span>
              )}
            </div>

            <button
              type="submit"
              className="pf-submit"
              disabled={passwordSubmitting}
            >
              {passwordSubmitting ? "Changing..." : "Change Password"}
            </button>
          </form>
        </div>
      </div>

      <ConfirmDangerModal
        isOpen={deletePhotoOpen}
        title="Delete Profile Photo"
        targetLabel={user?.name || user?.email || "Profile Picture"}
        warningText="This permanently removes your uploaded profile photo."
        confirmLabel="Delete Photo"
        loading={pictureUploading}
        onConfirm={confirmDeletePicture}
        onClose={() => setDeletePhotoOpen(false)}
      />
    </div>
  );
}
