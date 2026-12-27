import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import "./Login.css";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../../hooks/useToast";
import useAuth from "../../../hooks/useAuth";
import useTranslation from "../../../hooks/useTranslation";
import {
  LANGUAGE_OPTIONS,
  readAppearance,
  saveAppearance,
} from "../../../utils/appearancePreferences";
import ENDPOINTS from "../../../constants/endpoints";
import axiosInstance from "../../../api/axiosInstance";
import { getApiErrorMessage } from "../../../utils/phoneInput";
import DeveloperAttribution from "../../../component/developerAttribution/DeveloperAttribution";
import AuthLeftPanel from "../AuthLeftPanel";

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

// Validation Schema
const loginSchema = yup.object({
  email: yup
    .string()
    .required("Email is required")
    .email("Please enter a valid email address"),
  password: yup
    .string()
    .required("Password is required")
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password cannot exceed 100 characters"),
  rememberMe: yup.boolean(), // Optional, no validation rules needed
});

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();
  const { lang, t } = useTranslation();

  const { showToast } = useToast();

  //  React Hook Form setup
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      rememberMe: false,
    },
  });

  // Handle form submission with validation
  const onSubmit = (data) => {
    setLoading(true);
    axiosInstance
      .post(ENDPOINTS.AUTH.LOGIN, {
        email: data.email,
        password: data.password,
        rememberMe: data.rememberMe,
      })
      .then((response) => {
        const { data } = response;
        if (!data || !data.access_token || !data.user) {
          throw new Error("Invalid response from server");
        }
        login({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          user: data.user,
        });
        navigate("/dashboard");
        showToast("success", "Login successful");
      })
      .catch((error) => {
        showToast(
          "error",
          getApiErrorMessage(error, "Unable to sign in. Please try again."),
        );
      })
      .finally(() => {
        setLoading(false);
      });
  };

  return (
    <div className="login-root">
      {/* Left Panel */}
      <AuthLeftPanel className="login-left" />

      {/* Right Panel */}
      <div className="login-right">
        {/* Language Selector */}
        <div className="lang-selector">
          <GlobeIcon />
          <select
            aria-label={t("Language")}
            value={lang}
            onChange={(e) => {
              const curr = readAppearance(null);
              saveAppearance({ ...curr, language: e.target.value }, null);
            }}
            style={{
              border: "none",
              background: "transparent",
              color: "inherit",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              outline: "none",
            }}
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div className="form-wrapper">
          <div className="form-header">
            <img
              src="/assets/taza-logo-black.png"
              alt={t("Taza Printing Works")}
              className="taza-auth-logo-black"
            />
            <h2 className="form-title">{t("Welcome Back!")}</h2>
            <p className="form-subtitle">{t("Sign in to continue to your account")}</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit(onSubmit)}>
            {/* Username */}
            <div className="field-group">
              <label className="field-label">{t("Email")}</label>
              <div className={`input-wrap ${errors.email ? "error" : ""}`}>
                <span className="input-icon">
                  <UserIcon />
                </span>
                <input
                  type="email"
                  className="input-field"
                  placeholder="Enter your email"
                  autoComplete="email"
                  {...register("email")}
                />
              </div>
              {errors.email && (
                <p className="error-message">{errors.email.message}</p>
              )}
            </div>

            {/* Password */}
            <div className="field-group">
              <label className="field-label">{t("Password")}</label>
              <div className={`input-wrap ${errors.password ? "error" : ""}`}>
                <span className="input-icon">
                  <LockIcon />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  className="input-field"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  {...register("password")}
                />
                <button
                  type="button"
                  className="toggle-pw"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Toggle password visibility"
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
              {errors.password && (
                <p className="error-message">{errors.password.message}</p>
              )}
            </div>

            {/* Remember + Forgot */}
            <div className="form-options">
              <label className="remember-label">
                <input
                  type="checkbox"
                  className="remember-checkbox"
                  {...register("rememberMe")}
                />
                <span className="custom-checkbox" />
                <span>{t("Remember me")}</span>
              </label>
              <span
                className="forgot-link"
                onClick={() => navigate("/forgot-password")}
                style={{ cursor: "pointer" }}
              >
                {t("Forgot password?")}
              </span>
            </div>

            {/* Submit */}
            <button
              type="submit"
              className={`btn-signin ${loading ? "loading" : ""}`}
              disabled={loading}
            >
              {loading ? <span className="btn-signin-spinner" /> : t("Sign In")}
            </button>
          </form>

          <p className="contact-admin">
            Don't have an account?{" "}
            <span
              className="signin-link"
              onClick={() => navigate("/register")}
              style={{ cursor: "pointer" }}
            >
              Create account
            </span>{" "}
            |{" "}
            <span
              className="signin-link"
              onClick={() => navigate("/contact")}
              style={{ cursor: "pointer" }}
            >
              Contact Admin
            </span>
          </p>
        </div>
        <footer className="login-footer">
          <div>© {new Date().getFullYear()} Taza Printing Works. All rights reserved.</div>
          <DeveloperAttribution className="login-dev-attribution" />
        </footer>
      </div>
    </div>
  );
}
