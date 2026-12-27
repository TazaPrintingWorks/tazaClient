import { useEffect, useState } from "react";
import useModalLock from "../../../../component/lockedModal/useModalLock";
import { useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import {
  IconX,
  IconEye,
  IconEyeOff,
  IconChevronUp,
  IconChevronDown,
} from "@tabler/icons-react";
import "./UserFormModal.css";
import axiosInstance from "../../../../api/axiosInstance";
import {
  addNewUser,
  updateExistingUser,
} from "../../../../stateManagement/slices/user/userSlice";
import { useDispatch } from "react-redux";
import { useToast } from "../../../../hooks/useToast";
import ENDPOINTS from "../../../../constants/endpoints";
import {
  getPhoneMaxLength,
  isValidEthiopianPhone,
  PHONE_VALIDATION_MESSAGE,
  sanitizePhoneInput,
} from "../../../../utils/phoneInput";

const getSchema = (isEdit) =>
  yup.object({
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
      .required("Phone is required")
      .test("ethiopian-phone", PHONE_VALIDATION_MESSAGE, (value) =>
        isValidEthiopianPhone(value),
      ),
    role: yup
      .string()
      .oneOf(ROLES, "Select a valid role")
      .required("Role is required"),
    account_status: yup
      .string()
      .oneOf(STATUSES, "Select a valid account status")
      .required("Account status is required"),
    password: isEdit
      ? yup
          .string()
          .test(
            "optional-min",
            "Password must be at least 6 characters",
            (val) => !val || val.length >= 6,
          )
      : yup
          .string()
          .min(6, "Password must be at least 6 characters")
          .required("Password is required"),
    is_agreed: yup
      .boolean()
      .oneOf([true], "You must agree to the terms")
      .required(),
  });

const ROLES = ["admin", "assistant", "first_manager", "second_manager", "designer", "operator", "print_operator", "garment_operator", "store_keeper", "finance"];
const STATUSES = ["pending", "active", "suspended", "disabled"];

const UserFormModal = ({ isOpen, onClose, editUser }) => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();
  const isEdit = !!editUser;
  const [showPassword, setShowPassword] = useState(false);
  const [collapsePassword, setCollapsePassword] = useState(isEdit);

  const onSubmit = (data) => {
    setLoading(true);
    if (editUser) {
      axiosInstance
        .patch(ENDPOINTS.USERS.UPDATE(editUser.id), {
          ...data,
          password: data.password || undefined,
        })
        .then((res) => {
          if (!res.data) throw new Error("unable to register user");
          dispatch(updateExistingUser(res.data));
          onClose();
          showToast("success", "User updated successfully");
        })
        .catch((err) => {
          showToast("error", err.response?.data || err.message);
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      axiosInstance
        .post(ENDPOINTS.USERS.BASE, data)
        .then((res) => {
          if (!res.data) throw new Error("unable to register user");
          dispatch(addNewUser(res.data));
          showToast("success", "User registered successfully");
          onClose();
        })
        .catch((err) => {
          showToast("error", err.response?.data || err.message);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  };

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(getSchema(isEdit)),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      role: "",
      account_status: "pending",
      password: "",
      is_agreed: true,
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (editUser) {
        reset({
          name: editUser.name ?? "",
          email: editUser.email ?? "",
          phone: editUser.phone ?? "",
          role: editUser.role ?? "",
          account_status: editUser.account_status ?? "pending",
          password: "",
          is_agreed: editUser.is_agreed ?? true,
        });
      } else {
        reset({
          name: "",
          email: "",
          phone: "",
          role: "",
          account_status: "pending",
          password: "",
          is_agreed: true,
        });
      }
    }
  }, [isOpen, editUser, reset]);

  const currentPhone = useWatch({ control, name: "phone" });

  const { lockClassName, overlayProps, containerProps } = useModalLock(isOpen);

  if (!isOpen) return null;

  const onFormSubmit = (data) => {
    onSubmit({ ...data, phone: sanitizePhoneInput(data.phone) });
  };

  const onInvalidSubmit = (fieldErrors) => {
    const firstError = Object.values(fieldErrors || {})[0];
    showToast(
      "error",
      firstError?.message || "Please correct the highlighted fields.",
    );
  };

  return (
    <div className="ufm-overlay" role="presentation" {...overlayProps}>
      <div
        className={`ufm-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <div className="ufm-header">
          <h2 className="ufm-title">{isEdit ? "Edit User" : "Add New User"}</h2>
          <div className="ufm-header-actions">
            <button className="ufm-close" onClick={onClose} type="button">
              <IconX size={18} />
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit(onFormSubmit, onInvalidSubmit)}
          className="ufm-form"
          noValidate
        >
          {/* Full Name */}
          <div className="ufm-group">
            <label className="ufm-label">Full Name</label>
            <input
              className={`ufm-input ${errors.name ? "ufm-input--error" : ""}`}
              placeholder="e.g. John Doe"
              {...register("name")}
            />
            {errors.name && (
              <span className="ufm-error">{errors.name.message}</span>
            )}
          </div>

          {/* Email */}
          <div className="ufm-group">
            <label className="ufm-label">Email / Username</label>
            <input
              disabled={isEdit}
              style={{ opacity: isEdit ? "0.6" : 1 }}
              className={`ufm-input ${errors.email ? "ufm-input--error" : ""}`}
              placeholder="e.g. john@example.com"
              type="email"
              {...register("email")}
            />
            {errors.email && (
              <span className="ufm-error">{errors.email.message}</span>
            )}
          </div>

          {/* Phone */}
          <div className="ufm-group">
            <label className="ufm-label">Phone</label>
            <input
              className={`ufm-input ${errors.phone ? "ufm-input--error" : ""}`}
              placeholder="09XXXXXXXX or 2519XXXXXXXX"
              type="tel"
              inputMode="numeric"
              maxLength={getPhoneMaxLength(currentPhone)}
              {...register("phone", {
                onChange: (event) => {
                  event.target.value = sanitizePhoneInput(event.target.value);
                },
              })}
            />
            {errors.phone && (
              <span className="ufm-error">{errors.phone.message}</span>
            )}
          </div>

          {/* Password */}
          <div className="ufm-group">
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <label className="ufm-label">
                {isEdit
                  ? "New Password (leave blank to keep an old)"
                  : "Password"}
              </label>
              {isEdit && (
                <div
                  onClick={() => {
                    setCollapsePassword(!collapsePassword);
                  }}
                >
                  {collapsePassword ? (
                    <IconChevronUp size={22} />
                  ) : (
                    <IconChevronDown size={22} />
                  )}
                </div>
              )}
            </div>

            {(!isEdit || collapsePassword) && (
              <div className="ufm-password-wrapper">
                <input
                  className={`ufm-input ufm-password-input ${errors.password ? "ufm-input--error" : ""}`}
                  placeholder="Enter password"
                  type={showPassword ? "text" : "password"}
                  {...register("password")}
                />
                <button
                  type="button"
                  className="ufm-password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  tabIndex={-1}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <IconEyeOff size={16} />
                  ) : (
                    <IconEye size={16} />
                  )}
                </button>
              </div>
            )}
            {errors.password && (
              <span className="ufm-error">{errors.password.message}</span>
            )}
          </div>

          {/* Role + Status */}
          <div className="ufm-row">
            <div className="ufm-group">
              <label className="ufm-label">Role</label>
              <select
                className={`ufm-select ${errors.role ? "ufm-input--error" : ""}`}
                {...register("role")}
              >
                <option value="">Select role</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r.charAt(0).toUpperCase() + r.slice(1).replace("_", " ")}
                  </option>
                ))}
              </select>
              {errors.role && (
                <span className="ufm-error">{errors.role.message}</span>
              )}
            </div>

            <div className="ufm-group">
              <label className="ufm-label">Status</label>
              <select
                className={`ufm-select ${errors.account_status ? "ufm-input--error" : ""}`}
                {...register("account_status")}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {errors.account_status && (
                <span className="ufm-error">
                  {errors.account_status.message}
                </span>
              )}
            </div>
          </div>
          <div className="ufm-footer">
            <button
              disabled={isSubmitting | loading}
              type="button"
              className="ufm-btn-cancel"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="ufm-btn-submit"
              disabled={isSubmitting | loading}
            >
              {isEdit
                ? `Sav${loading ? "ing" : "e"} Changes`
                : `Add${loading ? "ing" : ""} User`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserFormModal;
