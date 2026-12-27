import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import axiosInstance from "../../../api/axiosInstance";
import "./Register.css";
import { useNavigate } from "react-router-dom";
import ENDPOINTS from "../../../constants/endpoints";
import DeveloperAttribution from "../../../component/developerAttribution/DeveloperAttribution";
import AuthLeftPanel from "../AuthLeftPanel";

/* ── Icons ────────────────────────────────────────────────── */
const UserIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="8" r="4" stroke="#9ca3af" strokeWidth="1.8" />
    <path
      d="M4 20c0-4 3.6-7 8-7s8 3 8 7"
      stroke="#9ca3af"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const EmailIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect
      x="3"
      y="5"
      width="18"
      height="14"
      rx="2"
      stroke="#9ca3af"
      strokeWidth="1.8"
    />
    <path
      d="M3 8l9 6 9-6"
      stroke="#9ca3af"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M6.6 10.8c1.4 2.8 3.8 5.1 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1L6.6 10.8z"
      stroke="#9ca3af"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

const LockIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect
      x="5"
      y="11"
      width="14"
      height="10"
      rx="2"
      stroke="#9ca3af"
      strokeWidth="1.8"
    />
    <path
      d="M8 11V7a4 4 0 0 1 8 0v4"
      stroke="#9ca3af"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="12" cy="16" r="1.5" fill="#9ca3af" />
  </svg>
);

const EyeIcon = ({ open }) =>
  open ? (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"
        stroke="#9ca3af"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="12" r="3" stroke="#9ca3af" strokeWidth="1.8" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.4 0-10-8-10-8a18.45 18.45 0 0 1 5.06-5.94"
        stroke="#9ca3af"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.4 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19"
        stroke="#9ca3af"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <line
        x1="1"
        y1="1"
        x2="23"
        y2="23"
        stroke="#9ca3af"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );

const GlobeIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
  >
    <circle cx="12" cy="12" r="9" stroke="#555" strokeWidth="1.6" />
    <path
      d="M12 3c-2.5 2.5-4 5.6-4 9s1.5 6.5 4 9"
      stroke="#555"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M12 3c2.5 2.5 4 5.6 4 9s-1.5 6.5-4 9"
      stroke="#555"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <line x1="3" y1="12" x2="21" y2="12" stroke="#555" strokeWidth="1.6" />
  </svg>
);

const ChevronDown = () => (
  <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
    <path
      d="M6 9l6 6 6-6"
      stroke="#555"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CheckCircleIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="success-icon"
  >
    <circle cx="12" cy="12" r="9" stroke="#10b981" strokeWidth="1.8" />
    <path
      d="M8 12l3 3 5-5"
      stroke="#10b981"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ── Password strength helper ─────────────────────────────── */
const getStrength = (pw) => {
  if (!pw) return { level: 0, label: "", color: "" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { level: 1, label: "Weak", color: "#ef4444" };
  if (score <= 3) return { level: 2, label: "Fair", color: "#f59e0b" };
  if (score === 4) return { level: 3, label: "Good", color: "#6366f1" };
  return { level: 4, label: "Strong", color: "#10b981" };
};

/* ── Yup validation schema — mirrors API payload ──────────── */
const registerSchema = yup.object({
  name: yup
    .string()
    .required("Full name is required")
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name cannot exceed 100 characters"),

  email: yup
    .string()
    .required("Email is required")
    .email("Enter a valid email address")
    .max(150, "Email cannot exceed 150 characters"),

  phone: yup
    .string()
    .required("Phone number is required")
    .matches(/^\+?[\d\s\-()]{7,15}$/, "Enter a valid phone number"),

  password: yup
    .string()
    .required("Password is required")
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password cannot exceed 100 characters"),

  confirmPassword: yup
    .string()
    .required("Please confirm your password")
    .oneOf([yup.ref("password")], "Passwords do not match"),

  is_agreed: yup
    .boolean()
    .oneOf([true], "You must accept the Terms and Privacy Policy to continue"),
});

/* ── Main component ───────────────────────────────────────── */
export default function Register() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [apiError, setApiError] = useState("");
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      is_agreed: false,
    },
  });

  const passwordValue = useWatch({ control, name: "password" });
  const isAgreed = useWatch({ control, name: "is_agreed" });
  const strength = getStrength(passwordValue);

  const onSubmit = (data) => {
    setLoading(true);
    setApiError("");

    // Build the exact API payload the backend expects
    const payload = {
      name: data.name,
      email: data.email,
      phone: data.phone,
      account_status: "pending", // New users start in pending status
      is_agreed: data.is_agreed,
      password: data.password,
      role: "admin",
    };

    axiosInstance
      .post(ENDPOINTS.AUTH.REGISTER, payload)
      .then(() => {
        setSubmitted(true);
      })
      .catch((error) => {
        setApiError(
          error.response?.data?.message ||
            error.response?.data?.detail ||
            "Registration failed. Please try again.",
        );
      })
      .finally(() => {
        setLoading(false);
      });
  };

  /* ── Success screen ─────────────────────────────────────── */
  if (submitted) {
    return (
      <div className="reg-root">
        <LeftPanel />
        <div className="reg-right">
          <LangSelector />
          <div className="form-wrapper success-wrapper">
            <CheckCircleIcon />
            <h2 className="form-title">Account Created!</h2>
            <p className="form-subtitle">
              Your account has been successfully registered.
            </p>
            <span
              className="btn-back-login"
              onClick={() => navigate("/login")}
              style={{ cursor: "pointer" }}
            >
              Back to Sign In
            </span>
          </div>
          <footer className="reg-footer">
            <div>© {new Date().getFullYear()} Taza Printing Works. All rights reserved.</div>
            <DeveloperAttribution className="login-dev-attribution" />
          </footer>
        </div>
      </div>
    );
  }

  /* ── Main form ──────────────────────────────────────────── */
  return (
    <div className="reg-root">
      <LeftPanel />

      <div className="reg-right">
        <LangSelector />

        <div className="form-wrapper">
          <div className="form-header">
            <h2 className="form-title">Create Account</h2>
            <p className="form-subtitle">
              Fill in the details below to register
            </p>
          </div>

          {/* API-level error banner */}
          {apiError && (
            <div className="api-error-banner">
              <span>⚠</span> {apiError}
            </div>
          )}

          <form
            className="reg-form"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            {/* ── Name (full width) ── */}
            <div className="field-group">
              <label className="field-label">
                Full Name <span className="req-star">*</span>
              </label>
              <div className={`input-wrap ${errors.name ? "error" : ""}`}>
                <span className="input-icon">
                  <UserIcon />
                </span>
                <input
                  type="text"
                  className={`input-field ${errors.name ? "input-error" : ""}`}
                  placeholder="Enter your full name"
                  autoComplete="name"
                  {...register("name")}
                />
              </div>
              {errors.name && (
                <p className="error-message">{errors.name.message}</p>
              )}
            </div>

            {/* ── Email ── */}
            <div className="field-group">
              <label className="field-label">
                Email Address <span className="req-star">*</span>
              </label>
              <div className={`input-wrap ${errors.email ? "error" : ""}`}>
                <span className="input-icon">
                  <EmailIcon />
                </span>
                <input
                  type="email"
                  className={`input-field ${errors.email ? "input-error" : ""}`}
                  placeholder="Enter your email address"
                  autoComplete="email"
                  {...register("email")}
                />
              </div>
              {errors.email && (
                <p className="error-message">{errors.email.message}</p>
              )}
            </div>

            {/* ── Phone ── */}
            <div className="field-group">
              <label className="field-label">
                Phone Number <span className="req-star">*</span>
              </label>
              <div className={`input-wrap ${errors.phone ? "error" : ""}`}>
                <span className="input-icon">
                  <PhoneIcon />
                </span>
                <input
                  type="tel"
                  className={`input-field ${errors.phone ? "input-error" : ""}`}
                  placeholder="e.g. +1 234 567 8900"
                  autoComplete="tel"
                  {...register("phone")}
                />
              </div>
              {errors.phone && (
                <p className="error-message">{errors.phone.message}</p>
              )}
            </div>

            {/* ── Password ── */}
            <div className="field-group">
              <label className="field-label">
                Password <span className="req-star">*</span>
              </label>
              <div className={`input-wrap ${errors.password ? "error" : ""}`}>
                <span className="input-icon">
                  <LockIcon />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  className={`input-field input-field--pw ${errors.password ? "input-error" : ""}`}
                  placeholder="Min. 8 characters"
                  autoComplete="new-password"
                  {...register("password")}
                />
                <button
                  type="button"
                  className="eye-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
              {errors.password && (
                <p className="error-message">{errors.password.message}</p>
              )}
              {/* Strength meter */}
              {passwordValue && !errors.password && (
                <div className="strength-bar-wrap">
                  <div className="strength-segments">
                    {[1, 2, 3, 4].map((i) => (
                      <span
                        key={i}
                        className="strength-seg"
                        style={{
                          background:
                            i <= strength.level ? strength.color : "#e5e7eb",
                        }}
                      />
                    ))}
                  </div>
                  <span
                    className="strength-label"
                    style={{ color: strength.color }}
                  >
                    {strength.label}
                  </span>
                </div>
              )}
            </div>

            {/* ── Confirm Password ── */}
            <div className="field-group">
              <label className="field-label">
                Confirm Password <span className="req-star">*</span>
              </label>
              <div
                className={`input-wrap ${errors.confirmPassword ? "error" : ""}`}
              >
                <span className="input-icon">
                  <LockIcon />
                </span>
                <input
                  type={showConfirm ? "text" : "password"}
                  className={`input-field input-field--pw ${errors.confirmPassword ? "input-error" : ""}`}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  {...register("confirmPassword")}
                />
                <button
                  type="button"
                  className="eye-btn"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label="Toggle confirm password visibility"
                >
                  <EyeIcon open={showConfirm} />
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="error-message">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>

            {/* ── Terms agreement ── */}
            <div className="agree-wrap">
              <label className="agree-label">
                <input
                  type="checkbox"
                  className="hidden-cb"
                  {...register("is_agreed")}
                />
                <span
                  className={`custom-checkbox ${isAgreed ? "cb-checked" : ""}`}
                />
                <span>
                  I agree to the{" "}
                  <a href="#terms" className="agree-link">
                    Terms of Service
                  </a>{" "}
                  and{" "}
                  <a href="#privacy" className="agree-link">
                    Privacy Policy
                  </a>
                </span>
              </label>
              {errors.is_agreed && (
                <p className="error-message">{errors.is_agreed.message}</p>
              )}
            </div>

            {/* ── Submit ── */}
            <button
              type="submit"
              className={`btn-register ${loading ? "loading" : ""}`}
              disabled={loading}
            >
              {loading ? (
                <span className="btn-signup-spinner" />
              ) : (
                "Create Account"
              )}
            </button>
          </form>

          <p className="signin-prompt">
            Already have an account?{" "}
            <span
              className="signin-link"
              onClick={() => navigate("/login")}
              style={{ cursor: "pointer" }}
            >
              Sign In
            </span>
          </p>
        </div>

        <footer className="reg-footer">
          <div>© {new Date().getFullYear()} Taza Printing Works. All rights reserved.</div>
          <DeveloperAttribution className="login-dev-attribution" />
        </footer>
      </div>
    </div>
  );
}

/* ── Shared sub-components ────────────────────────────────── */

function LeftPanel() {
  return <AuthLeftPanel className="reg-left" />;
}

function LangSelector() {
  return (
    <div className="lang-selector">
      <GlobeIcon />
      <span>English</span>
      <ChevronDown />
    </div>
  );
}
